// Structured logging + run bookkeeping for the pipeline.
//
// startRun()/finishRun() write rows to agent_runs; log() writes structured
// entries to agent_logs (with run_id + context). Console output is JSON so the
// Supabase function logs are machine-readable too. No silent failures: bookkeeping
// errors are surfaced to the console.

import type { SupabaseClient } from './db.ts'

export type Stage = 'pipeline' | 'scrape' | 'analyze' | 'sync'
export type RunStatus = 'running' | 'success' | 'failed' | 'skipped'
export type LogLevel = 'info' | 'success' | 'warning' | 'error'

export interface RunHandle {
  id: string
  startedAtMs: number
}

export interface FinishFields {
  status: RunStatus
  itemsIn?: number
  itemsOut?: number
  itemsFailed?: number
  error?: string | null
  metadata?: Record<string, unknown>
}

export interface LogOptions {
  runId?: string | null
  agentId?: string | null
  context?: Record<string, unknown>
}

export async function startRun(
  db: SupabaseClient,
  pipelineRunId: string,
  stage: Stage,
  agentId: string | null = null,
  metadata: Record<string, unknown> = {},
): Promise<RunHandle> {
  const { data, error } = await db
    .from('agent_runs')
    .insert({
      pipeline_run_id: pipelineRunId,
      stage,
      status: 'running',
      agent_id: agentId,
      metadata,
    })
    .select('id')
    .single()
  if (error) throw new Error(`startRun(${stage}) failed: ${error.message}`)
  return { id: data.id as string, startedAtMs: Date.now() }
}

export async function finishRun(
  db: SupabaseClient,
  run: RunHandle,
  fields: FinishFields,
): Promise<void> {
  const { error } = await db
    .from('agent_runs')
    .update({
      status: fields.status,
      finished_at: new Date().toISOString(),
      duration_ms: Date.now() - run.startedAtMs,
      items_in: fields.itemsIn ?? 0,
      items_out: fields.itemsOut ?? 0,
      items_failed: fields.itemsFailed ?? 0,
      error: fields.error ?? null,
      metadata: fields.metadata ?? {},
    })
    .eq('id', run.id)
  if (error) console.error(JSON.stringify({ level: 'error', message: `finishRun failed: ${error.message}` }))
}

export async function log(
  db: SupabaseClient,
  level: LogLevel,
  message: string,
  opts: LogOptions = {},
): Promise<void> {
  console.log(
    JSON.stringify({ ts: new Date().toISOString(), level, message, ...opts }),
  )
  const { error } = await db.from('agent_logs').insert({
    agent_id: opts.agentId ?? null,
    run_id: opts.runId ?? null,
    log_level: level,
    message,
    context: opts.context ?? {},
  })
  if (error) {
    console.error(JSON.stringify({ level: 'error', message: `log insert failed: ${error.message}` }))
  }
}
