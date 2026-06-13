import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface BezelProps {
  children: ReactNode
  className?: string
  /** Outer shell padding. Tighter looks crisper on small cards. */
  shellClassName?: string
  coreClassName?: string
  as?: 'div' | 'article' | 'section'
}

/**
 * Clean single-surface card. Previously a double-bezel container; now a simple
 * surface with a hairline border and a subtle soft shadow. Props are unchanged
 * so every consumer keeps working: `shellClassName` tunes the outer wrapper and
 * `coreClassName` tunes the content surface.
 */
export function Bezel({
  children,
  className,
  shellClassName,
  coreClassName,
}: BezelProps) {
  return (
    <div className={cn('rounded-2xl', shellClassName, className)}>
      <div
        className={cn(
          'h-full overflow-hidden rounded-2xl border border-hairline bg-surface',
          'shadow-[var(--shadow-card)]',
          coreClassName,
        )}
      >
        {children}
      </div>
    </div>
  )
}
