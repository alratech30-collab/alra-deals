import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export type BadgeTone = 'accent' | 'blue' | 'neutral' | 'danger' | 'warning' | 'outline'

const tones: Record<BadgeTone, string> = {
  accent: 'bg-accent/15 text-accent-deep dark:text-accent border-transparent',
  blue: 'bg-blue/12 text-blue-deep dark:text-blue-soft border-transparent',
  neutral: 'bg-surface-2 text-fg-muted border-hairline',
  danger: 'bg-danger/12 text-danger border-transparent',
  warning: 'bg-warning/15 text-warning border-transparent',
  outline: 'bg-surface text-fg-muted border-hairline-strong',
}

interface BadgeProps {
  children: ReactNode
  tone?: BadgeTone
  className?: string
  mono?: boolean
}

export function Badge({ children, tone = 'neutral', className, mono = false }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-5',
        mono && 'nums',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
