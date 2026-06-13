import { motion } from 'motion/react'
import { ArrowClockwise, CircleNotch } from '@phosphor-icons/react'
import type { Agent, AgentLog } from '@/types'
import { Bezel } from '@/components/ui'
import { cn, formatNumber, relativeTime } from '@/lib/utils'
import { springSnappy } from '@/lib/motion'

interface AgentStatusCardProps {
  agent: Agent
  logs?: AgentLog[]
  running?: boolean
  onRun?: (agentId: string) => void
}

const statusStyles: Record<Agent['status'], { dot: string; label: string; text: string }> = {
  active: { dot: 'bg-accent', label: 'Active', text: 'text-accent-deep dark:text-accent' },
  idle: { dot: 'bg-fg-subtle', label: 'Idle', text: 'text-fg-muted' },
  error: { dot: 'bg-danger', label: 'Error', text: 'text-danger' },
}

const levelColor: Record<AgentLog['level'], string> = {
  info: 'text-fg-subtle',
  success: 'text-accent-deep dark:text-accent',
  warning: 'text-warning',
  error: 'text-danger',
}

export function AgentStatusCard({ agent, logs = [], running = false, onRun }: AgentStatusCardProps) {
  const status = statusStyles[agent.status]
  const recentLogs = logs.slice(0, 4)

  return (
    <Bezel coreClassName="flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              {agent.status === 'active' && (
                <span
                  className={cn('absolute inline-flex h-full w-full rounded-full opacity-60', status.dot)}
                  style={{ animation: 'pulse-ring 1.8s ease-out infinite' }}
                />
              )}
              <span className={cn('relative inline-flex h-2.5 w-2.5 rounded-full', status.dot)} />
            </span>
            <span className={cn('nums text-xs uppercase tracking-[0.16em]', status.text)}>
              {status.label}
            </span>
          </div>
          <h3 className="font-serif text-lg text-fg">{agent.name}</h3>
        </div>

        <motion.button
          type="button"
          onClick={() => onRun?.(agent.id)}
          disabled={running}
          whileTap={{ scale: 0.95 }}
          transition={springSnappy}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full border border-hairline-strong bg-shell px-3 py-1.5 text-xs font-medium text-fg',
            'transition-colors hover:bg-surface-2 disabled:opacity-60',
          )}
        >
          {running ? (
            <CircleNotch weight="bold" className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ArrowClockwise weight="bold" className="h-3.5 w-3.5" />
          )}
          {running ? 'Running' : 'Run now'}
        </motion.button>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-fg-muted">{agent.description}</p>

      <div className="mt-4 grid grid-cols-3 gap-3 border-t border-hairline pt-4">
        <Stat label="Processed" value={formatNumber(agent.dealsProcessed)} />
        <Stat label="Success" value={`${agent.successRate}%`} />
        <Stat label="Last run" value={relativeTime(agent.lastRun)} />
      </div>

      {recentLogs.length > 0 && (
        <div className="mt-4 flex flex-col gap-1.5 rounded-xl border border-hairline bg-bg-soft p-3">
          <span className="nums text-[10px] uppercase tracking-[0.18em] text-fg-subtle">
            Recent logs
          </span>
          {recentLogs.map((log) => (
            <div key={log.id} className="flex items-start gap-2 nums text-xs leading-relaxed">
              <span className={cn('shrink-0', levelColor[log.level])}>
                {new Date(log.timestamp).toLocaleTimeString('en-US', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
              <span className="text-fg-muted">{log.message}</span>
            </div>
          ))}
        </div>
      )}
    </Bezel>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="nums text-sm font-semibold text-fg">{value}</span>
      <span className="nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle">{label}</span>
    </div>
  )
}
