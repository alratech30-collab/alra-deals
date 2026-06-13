import { useEffect, useState } from 'react'
import { Clock } from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

interface CountdownTimerProps {
  expiresAt: string
  variant?: 'inline' | 'block'
  className?: string
}

interface Remaining {
  days: number
  hours: number
  minutes: number
  seconds: number
  expired: boolean
}

function getRemaining(target: number): Remaining {
  const diff = target - Date.now()
  if (diff <= 0) return { days: 0, hours: 0, minutes: 0, seconds: 0, expired: true }
  const days = Math.floor(diff / 86400000)
  const hours = Math.floor((diff % 86400000) / 3600000)
  const minutes = Math.floor((diff % 3600000) / 60000)
  const seconds = Math.floor((diff % 60000) / 1000)
  return { days, hours, minutes, seconds, expired: false }
}

function pad(value: number): string {
  return value.toString().padStart(2, '0')
}

export function CountdownTimer({
  expiresAt,
  variant = 'inline',
  className,
}: CountdownTimerProps) {
  const target = new Date(expiresAt).getTime()
  const [remaining, setRemaining] = useState<Remaining>(() => getRemaining(target))

  useEffect(() => {
    const id = setInterval(() => setRemaining(getRemaining(target)), 1000)
    return () => clearInterval(id)
  }, [target])

  if (remaining.expired) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 nums text-sm font-semibold text-danger',
          className,
        )}
      >
        <Clock weight="bold" className="h-4 w-4 text-danger" />
        Expired
      </span>
    )
  }

  if (variant === 'inline') {
    return (
      <span
        className={cn('inline-flex items-center gap-1.5 nums text-sm text-fg-muted', className)}
      >
        <Clock weight="regular" className="h-4 w-4 text-fg-subtle" />
        {remaining.days > 0 && `${remaining.days}d `}
        {pad(remaining.hours)}:{pad(remaining.minutes)}:{pad(remaining.seconds)}
      </span>
    )
  }

  const units = [
    { label: 'Days', value: remaining.days },
    { label: 'Hrs', value: remaining.hours },
    { label: 'Min', value: remaining.minutes },
    { label: 'Sec', value: remaining.seconds },
  ]

  return (
    <div className={cn('flex items-center gap-2', className)}>
      {units.map((unit) => (
        <div
          key={unit.label}
          className="flex min-w-[3.25rem] flex-col items-center rounded-lg border border-hairline bg-surface-2 px-2 py-2"
        >
          <span className="nums text-xl font-semibold text-fg">{pad(unit.value)}</span>
          <span className="nums text-[10px] uppercase tracking-[0.18em] text-fg-subtle">
            {unit.label}
          </span>
        </div>
      ))}
    </div>
  )
}
