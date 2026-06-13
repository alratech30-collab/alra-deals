import type { HTMLAttributes, ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  /** Crisp single-surface card used in dense admin areas. */
  flat?: boolean
}

/**
 * A simpler single-surface card for dense areas (admin tables, side panels).
 * For hero and featured surfaces use Bezel instead.
 */
export function Card({ children, className, flat = false, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'border border-hairline bg-surface',
        flat ? 'rounded-xl' : 'rounded-2xl shadow-[var(--shadow-card)]',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}

export function CardHeader({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex items-center justify-between gap-3 px-5 pt-5', className)}>
      {children}
    </div>
  )
}

export function CardTitle({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <h3 className={cn('font-serif text-lg tracking-tight text-fg', className)}>{children}</h3>
  )
}

export function CardBody({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return <div className={cn('p-5', className)}>{children}</div>
}
