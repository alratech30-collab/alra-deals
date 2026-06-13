import { cn } from '@/lib/utils'

interface SkeletonProps {
  className?: string
}

/** Shimmering placeholder block. Animation is a transform/opacity sweep. */
export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-lg bg-shell',
        'after:absolute after:inset-0 after:-translate-x-full after:animate-[shimmer_1.6s_infinite]',
        'after:bg-gradient-to-r after:from-transparent after:via-white/10 after:to-transparent',
        className,
      )}
    />
  )
}
