import type { ReactNode } from 'react'
import { TrendUp, TrendDown } from '@phosphor-icons/react'
import { Card } from '@/components/ui'
import { cn } from '@/lib/utils'

interface AnalyticsChartCardProps {
  title: string
  subtitle?: string
  value?: string
  delta?: number
  children: ReactNode
  className?: string
}

/** Card chrome around a Recharts figure, with an optional headline value and delta. */
export function AnalyticsChartCard({
  title,
  subtitle,
  value,
  delta,
  children,
  className,
}: AnalyticsChartCardProps) {
  const positive = (delta ?? 0) >= 0
  return (
    <Card className={cn('flex flex-col p-5', className)}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h3 className="font-serif text-lg text-fg">{title}</h3>
          {subtitle && <span className="text-sm text-fg-muted">{subtitle}</span>}
        </div>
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
      {value && <span className="nums mt-2 text-3xl font-semibold text-fg">{value}</span>}
      <div className="mt-4 flex-1">{children}</div>
    </Card>
  )
}
