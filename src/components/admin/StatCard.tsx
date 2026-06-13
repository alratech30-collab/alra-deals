import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { TrendUp, TrendDown } from '@phosphor-icons/react'
import { Bezel } from '@/components/ui'
import { cn } from '@/lib/utils'
import { revealItem } from '@/lib/motion'

interface StatCardProps {
  label: string
  value: string
  delta?: number
  icon: ReactNode
  hint?: string
}

export function StatCard({ label, value, delta, icon, hint }: StatCardProps) {
  const positive = (delta ?? 0) >= 0
  return (
    <motion.div variants={revealItem}>
      <Bezel coreClassName="p-5">
        <div className="flex items-start justify-between">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg border border-hairline bg-surface-2 text-fg-muted">
            {icon}
          </span>
          {typeof delta === 'number' && (
            <span
              className={cn(
                'inline-flex items-center gap-1 nums text-xs font-medium',
                positive ? 'text-accent-deep dark:text-accent' : 'text-danger',
              )}
            >
              {positive ? (
                <TrendUp weight="bold" className="h-3.5 w-3.5" />
              ) : (
                <TrendDown weight="bold" className="h-3.5 w-3.5" />
              )}
              {positive ? '+' : ''}
              {delta}%
            </span>
          )}
        </div>
        <div className="mt-4 flex flex-col gap-1">
          <span className="nums text-3xl font-semibold tracking-tight text-fg">{value}</span>
          <span className="text-sm text-fg-muted">{label}</span>
          {hint && <span className="nums text-xs text-fg-subtle">{hint}</span>}
        </div>
      </Bezel>
    </motion.div>
  )
}
