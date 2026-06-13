import { motion } from 'motion/react'
import { easeOutExpo } from '@/lib/motion'
import { cn } from '@/lib/utils'

interface DealScoreMeterProps {
  score: number
  size?: number
  strokeWidth?: number
  showLabel?: boolean
  className?: string
}

function scoreColor(score: number): string {
  if (score >= 9) return 'var(--color-accent)'
  if (score >= 7.5) return 'var(--color-accent-soft)'
  if (score >= 6) return 'var(--color-blue)'
  return 'var(--color-warning)'
}

function scoreLabel(score: number): string {
  if (score >= 9) return 'Exceptional'
  if (score >= 7.5) return 'Strong'
  if (score >= 6) return 'Fair'
  return 'Watch'
}

/** Circular 0 to 10 gauge. Numbers use the monospace face for a financial read. */
export function DealScoreMeter({
  score,
  size = 132,
  strokeWidth = 10,
  showLabel = true,
  className,
}: DealScoreMeterProps) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  // Use a 270 degree arc (three quarters) for a gauge feel.
  const arcFraction = 0.75
  const arcLength = circumference * arcFraction
  const progress = Math.min(Math.max(score, 0), 10) / 10
  const color = scoreColor(score)

  return (
    <div className={cn('flex flex-col items-center', className)}>
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          style={{ transform: 'rotate(135deg)' }}
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="var(--hairline-strong)"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
          />
          <motion.circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
            initial={{ strokeDashoffset: arcLength }}
            whileInView={{ strokeDashoffset: arcLength * (1 - progress) }}
            viewport={{ once: true }}
            transition={{ duration: 1.1, ease: easeOutExpo }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="nums text-3xl font-semibold text-fg">{score.toFixed(1)}</span>
          <span className="nums text-[10px] uppercase tracking-[0.18em] text-fg-subtle">
            / 10
          </span>
        </div>
      </div>
      {showLabel && (
        <span
          className="mt-2 nums text-xs uppercase tracking-[0.16em]"
          style={{ color }}
        >
          {scoreLabel(score)}
        </span>
      )}
    </div>
  )
}

/** Compact horizontal bar used inside dense cards and tables. */
export function DealScoreBar({ score, className }: { score: number; className?: string }) {
  const progress = Math.min(Math.max(score, 0), 10) / 10
  const color = scoreColor(score)
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-hairline-strong">
        <motion.div
          className="h-full w-full rounded-full"
          style={{ background: color, transformOrigin: 'left' }}
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: progress }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, ease: easeOutExpo }}
        />
      </div>
      <span className="nums text-xs font-medium text-fg">{score.toFixed(1)}</span>
    </div>
  )
}
