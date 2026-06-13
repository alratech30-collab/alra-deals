import { motion } from 'motion/react'
import { cn } from '@/lib/utils'
import { springSnappy } from '@/lib/motion'

interface CategoryPillProps {
  label: string
  active?: boolean
  onClick?: () => void
  count?: number
}

export function CategoryPill({ label, active = false, onClick, count }: CategoryPillProps) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      transition={springSnappy}
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition-colors duration-200',
        active
          ? 'border-transparent bg-accent text-black'
          : 'border-hairline bg-surface text-fg-muted hover:border-hairline-strong hover:text-fg',
      )}
    >
      {label}
      {typeof count === 'number' && (
        <span className="nums text-xs text-fg-subtle">{count}</span>
      )}
    </motion.button>
  )
}
