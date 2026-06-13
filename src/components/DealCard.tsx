import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowUpRight, Sparkle, BookmarkSimple, ArrowsLeftRight } from '@phosphor-icons/react'
import type { Deal } from '@/types'
import { Bezel, Badge } from '@/components/ui'
import { DealScoreBar } from './DealScoreMeter'
import { CountdownTimer } from './CountdownTimer'
import { formatPrice, savingsAmount, discountPercent } from '@/lib/utils'
import { revealItem } from '@/lib/motion'
import { useWatchlist } from '@/context/WatchlistContext'
import { useComparison } from '@/context/ComparisonContext'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'

interface DealCardProps {
  deal: Deal
  merchantName?: string
  index?: number
}

export function DealCard({ deal, merchantName }: DealCardProps) {
  const { user } = useAuth()
  const { toggleSave, isSaved } = useWatchlist()
  const { addToCompare, removeFromCompare, isComparing } = useComparison()
  const saved = savingsAmount(deal.originalPrice, deal.salePrice)
  const discount = discountPercent(deal.originalPrice, deal.salePrice)

  const handleBookmark = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    void toggleSave(deal.id)
  }

  const handleCompare = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (isComparing(deal.id)) {
      removeFromCompare(deal.id)
    } else {
      addToCompare(deal)
    }
  }

  return (
    <motion.div variants={revealItem} className="h-full">
      <Link to={`/deal/${deal.id}`} className="group block h-full active:scale-[0.985] transition-transform duration-150 ease-out">
        <Bezel
          className="h-full transition-shadow duration-200 group-hover:shadow-[var(--shadow-card-hover)]"
          coreClassName="flex h-full flex-col"
        >
          <div className="relative aspect-[16/10] overflow-hidden bg-surface-2">
            <img
              src={deal.productImage}
              alt={deal.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.04]"
            />
            {/* Top-Right action buttons */}
            <div className="absolute right-3 top-3 flex items-center gap-1.5 z-10">
              <button
                type="button"
                onClick={handleCompare}
                className={cn(
                  "flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-md transition-colors",
                  isComparing(deal.id)
                    ? "border-accent/40 bg-accent/80 text-black"
                    : "border-hairline bg-surface/70 text-fg-muted hover:bg-surface hover:text-fg"
                )}
                title={isComparing(deal.id) ? "Remove from comparison" : "Compare this deal"}
              >
                <ArrowsLeftRight weight={isComparing(deal.id) ? "bold" : "regular"} className="h-4 w-4" />
              </button>
              {user && (
                <button
                  type="button"
                  onClick={handleBookmark}
                  className={cn(
                    "flex h-8 w-8 items-center justify-center rounded-lg border backdrop-blur-md transition-colors",
                    isSaved(deal.id)
                      ? "border-accent/40 bg-accent/80 text-black"
                      : "border-hairline bg-surface/70 text-fg-muted hover:bg-surface hover:text-fg"
                  )}
                  title={isSaved(deal.id) ? "Remove from watchlist" : "Save to watchlist"}
                >
                  <BookmarkSimple weight={isSaved(deal.id) ? "fill" : "regular"} className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="absolute left-3 top-3 flex items-center gap-2">
              <span className="rounded-md bg-accent px-2 py-1 nums text-xs font-bold text-black shadow-sm">
                -{discount}%
              </span>
              {deal.trending && (
                <Badge tone="blue" className="bg-surface/90 backdrop-blur-sm">
                  <Sparkle weight="fill" className="h-3 w-3" />
                  Trending
                </Badge>
              )}
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2.5 p-4">
            <div className="flex items-center justify-between gap-2">
              {merchantName ? (
                <span className="truncate text-xs font-medium text-fg-subtle">{merchantName}</span>
              ) : (
                <span />
              )}
              <span className="shrink-0 rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-medium text-fg-muted">
                {deal.category}
              </span>
            </div>

            <h3 className="line-clamp-2 text-base font-semibold leading-snug text-fg transition-colors group-hover:text-accent-deep dark:group-hover:text-accent">
              {deal.title}
            </h3>

            <div className="mt-auto flex items-end justify-between gap-3 pt-2">
              <div className="flex flex-col">
                <span className="nums text-xs text-fg-subtle line-through">
                  {formatPrice(deal.originalPrice)}
                </span>
                <span className="nums text-2xl font-bold text-fg">
                  {formatPrice(deal.salePrice)}
                </span>
              </div>
              <span className="nums rounded-md bg-accent/15 px-2 py-1 text-sm font-semibold text-accent-deep dark:text-accent">
                Save {formatPrice(saved)}
              </span>
            </div>

            <DealScoreBar score={deal.dealScore} className="pt-1" />

            <div className="flex items-center justify-between border-t border-hairline pt-3">
              <CountdownTimer expiresAt={deal.expiresAt} />
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-accent-deep transition-colors dark:text-accent">
                View deal
                <ArrowUpRight
                  weight="bold"
                  className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                />
              </span>
            </div>
          </div>
        </Bezel>
      </Link>
    </motion.div>
  )
}
