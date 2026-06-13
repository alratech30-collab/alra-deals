// Core pipeline orchestration shared by `pipeline-orchestrator` (cron) and
// `run-pipeline` (admin "Run now"). Implements the strict, guarded workflow:
//
//   acquire lock -> SCRAPE (validate non-empty) -> ANALYZE (validate/dedupe)
//   -> SYNC (idempotent upsert) -> update ai_agents -> release lock (always)
//
// Each stage writes an agent_runs row + agent_logs entries. No silent failures.

import type { SupabaseClient } from './db.ts'
import type { AnalyzedDeal, DealSourceRow, RawDeal } from './types.ts'
import { getConnector } from './connectors/index.ts'
import { analyze, dedupeBatch } from './analysis.ts'
import { upsertDeals } from './sync.ts'
import { withRetry } from './retry.ts'
import { finishRun, log, startRun } from './logging.ts'

const LOCK_KEY = 'deal_pipeline'
const LOCK_TTL_SECONDS = 1800

export interface PipelineOptions {
  trigger: 'cron' | 'manual'
  triggeredBy?: string
}

export interface PipelineResult {
  pipelineRunId: string
  status: 'success' | 'failed' | 'skipped'
  scraped: number
  analyzed: number
  synced: { merchantsCreated: number; productsUpserted: number; dealsUpserted: number }
  message: string
}

type AgentMap = Record<string, string> // agent type -> id

async function loadAgents(db: SupabaseClient): Promise<AgentMap> {
  const { data } = await db.from('ai_agents').select('id, type')
  const map: AgentMap = {}
  for (const a of (data ?? []) as { id: string; type: string | null }[]) {
    if (a.type) map[a.type] = a.id
  }
  return map
}

async function touchAgent(
  db: SupabaseClient,
  agentId: string | undefined,
  status: 'active' | 'idle' | 'error',
  processedDelta: number,
  successRate: number | null,
): Promise<void> {
  if (!agentId) return
  const { data } = await db
    .from('ai_agents')
    .select('processed_count')
    .eq('id', agentId)
    .maybeSingle()
  const current = (data as { processed_count: number } | null)?.processed_count ?? 0
  await db
    .from('ai_agents')
    .update({
      status,
      last_run: new Date().toISOString(),
      processed_count: current + Math.max(0, processedDelta),
      ...(successRate != null ? { success_rate: successRate } : {}),
    })
    .eq('id', agentId)
}

export async function runPipeline(
  db: SupabaseClient,
  opts: PipelineOptions,
): Promise<PipelineResult> {
  const pipelineRunId = crypto.randomUUID()

  // 1. Single-run guard.
  const { data: lockData, error: lockErr } = await db.rpc('acquire_pipeline_lock', {
    p_key: LOCK_KEY,
    p_ttl_seconds: LOCK_TTL_SECONDS,
  })
  if (lockErr) throw new Error(`Failed to acquire pipeline lock: ${lockErr.message}`)
  if (lockData !== true) {
    const skip = await startRun(db, pipelineRunId, 'pipeline', null, { trigger: opts.trigger })
    await log(db, 'warning', 'Pipeline already running; this invocation was skipped.', {
      runId: skip.id,
      context: { trigger: opts.trigger },
    })
    await finishRun(db, skip, { status: 'skipped', metadata: { reason: 'lock_held' } })
    return {
      pipelineRunId,
      status: 'skipped',
      scraped: 0,
      analyzed: 0,
      synced: { merchantsCreated: 0, productsUpserted: 0, dealsUpserted: 0 },
      message: 'Another pipeline run is already in progress.',
    }
  }

  const agents = await loadAgents(db)
  const pipelineRun = await startRun(db, pipelineRunId, 'pipeline', null, {
    trigger: opts.trigger,
    triggeredBy: opts.triggeredBy ?? null,
  })

  try {
    await log(db, 'info', `Pipeline started (${opts.trigger}).`, {
      runId: pipelineRun.id,
      context: { pipelineRunId },
    })

    // 2. Load enabled sources by priority.
    const { data: sourcesData, error: srcErr } = await db
      .from('deal_sources')
      .select('id, name, slug, source_type, enabled, config, credentials, priority')
      .eq('enabled', true)
      .order('priority', { ascending: true })
    if (srcErr) throw new Error(`Failed to load deal_sources: ${srcErr.message}`)
    const sources = (sourcesData ?? []) as DealSourceRow[]

    // ===== SCRAPE =====
    const scrapeRun = await startRun(db, pipelineRunId, 'scrape', agents.Discovery ?? null, {
      sources: sources.map((s) => s.slug),
    })
    const rawDeals: RawDeal[] = []
    let scrapeFailures = 0
    if (sources.length === 0) {
      await log(db, 'warning', 'No enabled deal sources configured.', {
        runId: scrapeRun.id,
        agentId: agents.Discovery,
      })
    }
    for (const source of sources) {
      try {
        const connector = getConnector(source.source_type)
        const items = await withRetry(
          () => connector.fetchDeals(source.config ?? {}, source.credentials ?? {}, source),
          { retries: 3, baseDelayMs: 500, timeoutMs: 20_000 },
        )
        rawDeals.push(...items)
        await log(db, 'success', `Scraped ${items.length} item(s) from "${source.name}".`, {
          runId: scrapeRun.id,
          agentId: agents.Discovery,
          context: { source: source.slug, count: items.length },
        })
        await db
          .from('deal_sources')
          .update({ last_run_at: new Date().toISOString(), last_status: 'success' })
          .eq('id', source.id)
      } catch (err) {
        scrapeFailures++
        const message = err instanceof Error ? err.message : String(err)
        await log(db, 'error', `Source "${source.name}" failed: ${message}`, {
          runId: scrapeRun.id,
          agentId: agents.Discovery,
          context: { source: source.slug },
        })
        await db
          .from('deal_sources')
          .update({ last_run_at: new Date().toISOString(), last_status: 'failed' })
          .eq('id', source.id)
      }
    }
    await finishRun(db, scrapeRun, {
      status: rawDeals.length > 0 ? 'success' : scrapeFailures > 0 ? 'failed' : 'success',
      itemsIn: sources.length,
      itemsOut: rawDeals.length,
      itemsFailed: scrapeFailures,
    })
    await touchAgent(db, agents.Discovery, 'active', rawDeals.length, null)

    // Guard: empty scrape => stop (no analyze/sync).
    if (rawDeals.length === 0) {
      await log(db, 'warning', 'Scrape produced no deals; skipping analyze and sync.', {
        runId: pipelineRun.id,
      })
      await finishRun(db, pipelineRun, {
        status: 'skipped',
        itemsIn: sources.length,
        itemsOut: 0,
        metadata: { reason: 'empty_scrape', scrapeFailures },
      })
      return {
        pipelineRunId,
        status: 'skipped',
        scraped: 0,
        analyzed: 0,
        synced: { merchantsCreated: 0, productsUpserted: 0, dealsUpserted: 0 },
        message: 'No deals were scraped.',
      }
    }

    // ===== ANALYZE =====
    const analyzeRun = await startRun(db, pipelineRunId, 'analyze', agents.Analysis ?? null)
    let analyzed: AnalyzedDeal[]
    try {
      const scored: AnalyzedDeal[] = []
      let dropped = 0
      for (const raw of rawDeals) {
        const result = await analyze(raw)
        if (result) scored.push(result)
        else dropped++
      }
      analyzed = dedupeBatch(scored)
      await finishRun(db, analyzeRun, {
        status: 'success',
        itemsIn: rawDeals.length,
        itemsOut: analyzed.length,
        itemsFailed: dropped,
        metadata: { dropped, dedupedFrom: scored.length },
      })
      await log(db, 'success', `Analyzed ${analyzed.length} valid deal(s); dropped ${dropped}.`, {
        runId: analyzeRun.id,
        agentId: agents.Analysis,
      })
      await touchAgent(db, agents.Analysis, 'active', analyzed.length, null)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      await finishRun(db, analyzeRun, { status: 'failed', itemsIn: rawDeals.length, error: message })
      await touchAgent(db, agents.Analysis, 'error', 0, null)
      throw new Error(`Analyze stage failed: ${message}`, { cause: err })
    }

    // Guard: nothing valid => stop before sync.
    if (analyzed.length === 0) {
      await log(db, 'warning', 'No valid deals after analysis; skipping sync.', {
        runId: pipelineRun.id,
      })
      await finishRun(db, pipelineRun, {
        status: 'skipped',
        itemsIn: rawDeals.length,
        itemsOut: 0,
        metadata: { reason: 'no_valid_deals' },
      })
      return {
        pipelineRunId,
        status: 'skipped',
        scraped: rawDeals.length,
        analyzed: 0,
        synced: { merchantsCreated: 0, productsUpserted: 0, dealsUpserted: 0 },
        message: 'No valid deals after analysis.',
      }
    }

    // ===== SYNC =====
    const syncRun = await startRun(db, pipelineRunId, 'sync', agents.Verification ?? null)
    let syncResult
    try {
      syncResult = await withRetry(() => upsertDeals(db, analyzed), {
        retries: 3,
        baseDelayMs: 800,
        timeoutMs: 30_000,
      })
      await finishRun(db, syncRun, {
        status: 'success',
        itemsIn: analyzed.length,
        itemsOut: syncResult.dealsUpserted,
        metadata: syncResult,
      })
      await log(
        db,
        'success',
        `Synced ${syncResult.dealsUpserted} deal(s), ${syncResult.productsUpserted} product(s), ${syncResult.merchantsCreated} new merchant(s).`,
        { runId: syncRun.id, agentId: agents.Verification },
      )
      await touchAgent(db, agents.Verification, 'active', syncResult.dealsUpserted, 100)
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      await finishRun(db, syncRun, { status: 'failed', itemsIn: analyzed.length, error: message })
      await touchAgent(db, agents.Verification, 'error', 0, null)
      throw new Error(`Sync stage failed: ${message}`, { cause: err })
    }

    // ===== DONE =====
    await finishRun(db, pipelineRun, {
      status: 'success',
      itemsIn: rawDeals.length,
      itemsOut: syncResult.dealsUpserted,
      metadata: { scraped: rawDeals.length, analyzed: analyzed.length, synced: syncResult },
    })
    await log(db, 'success', 'Pipeline completed successfully.', { runId: pipelineRun.id })

    return {
      pipelineRunId,
      status: 'success',
      scraped: rawDeals.length,
      analyzed: analyzed.length,
      synced: syncResult,
      message: 'Pipeline completed successfully.',
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    await finishRun(db, pipelineRun, { status: 'failed', error: message })
    await log(db, 'error', `Pipeline failed: ${message}`, { runId: pipelineRun.id })
    return {
      pipelineRunId,
      status: 'failed',
      scraped: 0,
      analyzed: 0,
      synced: { merchantsCreated: 0, productsUpserted: 0, dealsUpserted: 0 },
      message,
    }
  } finally {
    // Always release the lock.
    const { error: relErr } = await db.rpc('release_pipeline_lock', { p_key: LOCK_KEY })
    if (relErr) console.error(JSON.stringify({ level: 'error', message: `release lock failed: ${relErr.message}` }))
  }
}
