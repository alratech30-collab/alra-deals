import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { Eyebrow } from '@/components/ui'
import { revealItem, revealContainer, viewportOnce } from '@/lib/motion'

interface SectionHeadingProps {
  eyebrow: string
  title: string
  description?: string
  action?: ReactNode
  align?: 'left' | 'center'
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
  align = 'left',
}: SectionHeadingProps) {
  return (
    <motion.div
      variants={revealContainer}
      initial="hidden"
      whileInView="visible"
      viewport={viewportOnce}
      className={
        align === 'center'
          ? 'flex flex-col items-center text-center'
          : 'flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-end'
      }
    >
      <div className={align === 'center' ? 'flex max-w-2xl flex-col items-center gap-4' : 'flex max-w-2xl flex-col gap-4'}>
        <motion.div variants={revealItem}>
          <Eyebrow>{eyebrow}</Eyebrow>
        </motion.div>
        <motion.h2
          variants={revealItem}
          className="font-serif text-3xl leading-tight tracking-tight text-fg sm:text-4xl"
        >
          {title}
        </motion.h2>
        {description && (
          <motion.p variants={revealItem} className="text-base leading-relaxed text-fg-muted">
            {description}
          </motion.p>
        )}
      </div>
      {action && (
        <motion.div variants={revealItem} className="shrink-0">
          {action}
        </motion.div>
      )}
    </motion.div>
  )
}
