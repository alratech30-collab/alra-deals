import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

interface EyebrowProps {
  children: ReactNode
  className?: string
  dot?: boolean
}

/** Small uppercase tag placed above major headings. */
export function Eyebrow({ children, className, dot = true }: EyebrowProps) {
  return (
    <span className={cn('eyebrow', className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
      {children}
    </span>
  )
}
