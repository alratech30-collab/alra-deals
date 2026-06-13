import { useCallback, useEffect, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import { Terminal, Play, Lightning, CircleNotch, CheckCircle, XCircle, MinusCircle } from '@phosphor-icons/react'
import type { Agent, AgentLog } from '@/types'
import {
  getAgents,
  getAgentLogs,
  getAgentRuns,
  triggerPipeline,
  type AgentRun,
  type TriggerPipelineResult,
} from '@/lib/api'
import { useRealtime } from '@/hooks/useRealtime'
import { AgentStatusCard } from '@/components/AgentStatusCard'
import { Bezel, Button, Card, Skeleton } from '@/components/ui'
import { cn, relativeTime } from '@/lib/utils'
import { revealContainer, revealItem } from '@/lib/motion'

const levelColor: Record<AgentLog['level'], string> = {
  info: 'text-fg-subtle',
  success: 'text-accent-deep dark:text-accent',
  warning: 'text-warning',
  error: 'text-danger',
}

const runStatusStyle: Record<AgentRun['status'], { tone: string; Icon: typeof CheckCircle }> = {
  success: { tone: 'text-accent-deep dark:text-accent', Icon: CheckCircle },
  failed: { tone: 'text-danger', Icon: XCircle },
  skipped: { tone: 'text-warning', Icon: MinusCircle },
  running: { tone: 'text-blue', Icon: CircleNotch },
}

export function AgentsPage() {
  const [agents, setAgents] = useState<Agent[]>([])
  const [logs, setLogs] = useState<AgentLog[]>([])
  const [runs, setRuns] = useState<AgentRun[]>([])
  const [loading, setLoading] = useState(true)
  const [running, setRunning] = useState(false)
  const [filter, setFilter] = useState<string>('all')
  const [banner, setBanner] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null)

  const loadAgents = useCallback(() => {
    void getAgents().then(setAgents).catch(() => {})
  }, [])
  const loadLogs = useCallback(() => {
    void getAgentLogs().then(setLogs).catch(() => {})
  }, [])
  const loadRuns = useCallback(() => {
    void getAgentRuns(24).then(setRuns).catch(() => {})
  }, [])

  useEffect(() => {
    Promise.all([getAgents(), getAgentLogs(), getAgentRuns(24)])
      .then(([a, l, r]) => {
        setAgents(a)
        setLogs(l)
        setRuns(r)
      })
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  // Live updates: logs + runs stream in as the pipeline executes.
  useRealtime('agent_logs', loadLogs)
  useRealtime('agent_runs', () => {
    loadRuns()
    loadAgents()
  })

  const logsByAgent = useMemo(() => {
    const map: Record<string, AgentLog[]> = {}
    for (const log of logs) {
      map[log.agentId] = map[log.agentId] ?? []
      map[log.agentId].push(log)
    }
    return map
  }, [logs])

  const filteredLogs = filter === 'all' ? logs : logs.filter((l) => l.agentId === filter)

  async function runPipelineNow() {
    if (running) return
    setRunning(true)
    setBanner(null)
    try {
      const result: TriggerPipelineResult = await triggerPipeline()
      const ok = result.status === 'success' || result.status === 'skipped'
      setBanner({
        tone: ok ? 'ok' : 'err',
        text:
          result.status === 'success'
            ? `Pipeline complete: scraped ${result.scraped}, analyzed ${result.analyzed}, synced ${result.synced.dealsUpserted} deal(s).`
            : result.message,
      })
      loadRuns()
      loadLogs()
      loadAgents()
    } catch (err) {
      setBanner({
        tone: 'err',
        text: err instanceof Error ? err.message : 'Failed to start the pipeline.',
      })
    } finally {
      setRunning(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Pipeline control */}
      <Bezel coreClassName="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <h2 className="flex items-center gap-2 font-serif text-lg text-fg">
            <Lightning weight="fill" className="h-5 w-5 text-accent" />
            Deal pipeline
          </h2>
          <p className="text-sm text-fg-muted">
            Run the full scrape, analyze and sync cycle now. It also runs automatically every day.
          </p>
          {banner && (
            <p
              className={cn(
                'mt-1 text-sm',
                banner.tone === 'ok' ? 'text-accent-deep dark:text-accent' : 'text-danger',
              )}
            >
              {banner.text}
            </p>
          )}
        </div>
        <Button onClick={runPipelineNow} disabled={running}>
          {running ? (
            <CircleNotch weight="bold" className="h-4 w-4 animate-spin" />
          ) : (
            <Play weight="fill" className="h-4 w-4" />
          )}
          {running ? 'Running pipeline' : 'Run pipeline now'}
        </Button>
      </Bezel>

      <motion.div
        variants={revealContainer}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
      >
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-72 rounded-2xl" />
            ))
          : agents.map((agent) => (
              <motion.div key={agent.id} variants={revealItem}>
                <AgentStatusCard
                  agent={agent}
                  logs={logsByAgent[agent.id] ?? []}
                  running={running}
                  onRun={runPipelineNow}
                />
              </motion.div>
            ))}
      </motion.div>

      {/* Recent pipeline runs */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-hairline p-5">
          <h3 className="font-serif text-lg text-fg">Recent runs</h3>
          <span className="nums text-xs uppercase tracking-[0.14em] text-fg-subtle">
            agent_runs
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-hairline text-left">
                {['Stage', 'Status', 'In', 'Out', 'Failed', 'Duration', 'Started'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="border-b border-hairline">
                    <td colSpan={7} className="px-4 py-3">
                      <Skeleton className="h-6 w-full" />
                    </td>
                  </tr>
                ))
              ) : runs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-10 text-center text-fg-muted">
                    No runs yet. Trigger the pipeline to see results here.
                  </td>
                </tr>
              ) : (
                runs.map((run) => {
                  const s = runStatusStyle[run.status]
                  return (
                    <tr key={run.id} className="border-b border-hairline hover:bg-shell">
                      <td className="px-4 py-3 font-medium capitalize text-fg">{run.stage}</td>
                      <td className="px-4 py-3">
                        <span className={cn('inline-flex items-center gap-1.5', s.tone)}>
                          <s.Icon
                            weight="fill"
                            className={cn('h-4 w-4', run.status === 'running' && 'animate-spin')}
                          />
                          <span className="capitalize">{run.status}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 nums text-fg-muted">{run.itemsIn}</td>
                      <td className="px-4 py-3 nums text-fg-muted">{run.itemsOut}</td>
                      <td className="px-4 py-3 nums text-fg-muted">{run.itemsFailed}</td>
                      <td className="px-4 py-3 nums text-fg-muted">
                        {run.durationMs != null ? `${run.durationMs} ms` : '--'}
                      </td>
                      <td className="px-4 py-3 nums text-fg-subtle">{relativeTime(run.startedAt)}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Live logs viewer */}
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-hairline p-5 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="flex items-center gap-2 font-serif text-lg text-fg">
            <Terminal weight="regular" className="h-5 w-5 text-fg-muted" />
            Pipeline logs
          </h3>
          <div className="flex flex-wrap gap-2">
            <FilterChip label="All" active={filter === 'all'} onClick={() => setFilter('all')} />
            {agents.map((a) => (
              <FilterChip
                key={a.id}
                label={a.type}
                active={filter === a.id}
                onClick={() => setFilter(a.id)}
              />
            ))}
          </div>
        </div>
        <div className="max-h-96 overflow-y-auto bg-bg-soft p-4">
          {filteredLogs.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-fg-muted">
              <Play weight="regular" className="h-5 w-5" />
              No logs yet. Run the pipeline to see output here.
            </div>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {filteredLogs.map((log) => (
                <li
                  key={log.id}
                  className="flex items-start gap-3 nums text-xs leading-relaxed"
                >
                  <span className="shrink-0 text-fg-subtle">
                    {new Date(log.timestamp).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                  <span className={cn('shrink-0 uppercase', levelColor[log.level])}>
                    {log.level}
                  </span>
                  <span className="text-fg-muted">{log.message}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Card>
    </div>
  )
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string
  active: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'rounded-full border px-3 py-1 nums text-xs uppercase tracking-[0.12em] transition-colors',
        active
          ? 'border-accent/40 bg-accent/12 text-accent-deep dark:text-accent'
          : 'border-hairline bg-shell text-fg-muted hover:text-fg',
      )}
    >
      {label}
    </button>
  )
}
