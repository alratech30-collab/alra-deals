import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowRight } from '@phosphor-icons/react'
import type { Deal } from '@/types'
import { Bezel, Badge, Eyebrow } from '@/components/ui'
import { PriceComparisonBlock } from './PriceComparisonBlock'
import { DealScoreMeter } from './DealScoreMeter'
import { CountdownTimer } from './CountdownTimer'
import { revealItem } from '@/lib/motion'
import { discountPercent } from '@/lib/utils'

interface FeaturedDealBannerProps {
  deal: Deal
  merchantName?: string
  priority?: boolean
}

/**
 * Large editorial banner for the lead featured deal. Asymmetric split: imagery
 * on one side, the financial breakdown on the other.
 */
export function FeaturedDealBanner({ deal, merchantName, priority }: FeaturedDealBannerProps) {
  const discount = discountPercent(deal.originalPrice, deal.salePrice)

  return (
    <motion.div variants={revealItem}>
      <Bezel coreClassName="overflow-hidden">
        <div className="grid grid-cols-1 lg:grid-cols-2">
          <div className="relative min-h-[18rem] overflow-hidden bg-surface-2 lg:min-h-[26rem]">
            <img
              src={deal.productImage}
              alt={deal.title}
              loading={priority ? 'eager' : 'lazy'}
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div className="absolute left-5 top-5 flex items-center gap-2">
              <Badge tone="accent" className="bg-accent text-black">
                Editor's pick
              </Badge>
              {deal.trending && <Badge tone="blue" className="bg-surface/90 backdrop-blur-sm">Trending</Badge>}
            </div>
            <div className="absolute bottom-5 left-5 flex items-center gap-3">
              <span className="rounded-md bg-accent px-3 py-1.5 nums text-base font-bold text-black shadow-sm">
                -{discount}%
              </span>
              <span className="rounded-full bg-surface/90 px-2.5 py-1 text-xs font-medium text-fg-muted backdrop-blur-sm">
                {deal.category}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-5 p-6 lg:p-8">
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-3">
                <Eyebrow>{merchantName ?? 'Verified deal'}</Eyebrow>
                <h2 className="font-serif text-2xl leading-tight text-fg lg:text-3xl">
                  {deal.title}
                </h2>
              </div>
              <DealScoreMeter score={deal.dealScore} size={96} strokeWidth={8} showLabel={false} />
            </div>

            <p className="max-w-prose text-sm leading-relaxed text-fg-muted">
              {deal.aiExplanation}
            </p>

            <PriceComparisonBlock
              originalPrice={deal.originalPrice}
              salePrice={deal.salePrice}
              discountPercent={discount}
              size="lg"
            />

            <div className="mt-auto flex flex-wrap items-center justify-between gap-4 pt-2">
              <CountdownTimer expiresAt={deal.expiresAt} variant="inline" />
              <Link
                to={`/deal/${deal.id}`}
                className="group inline-flex items-center gap-2 rounded-full bg-fg py-3 pl-6 pr-2 text-sm font-medium text-bg transition-opacity hover:opacity-90 active:scale-[0.98]"
              >
                View deal
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-bg/15 transition-transform duration-300 group-hover:translate-x-0.5">
                  <ArrowRight weight="bold" className="h-4 w-4" />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </Bezel>
    </motion.div>
  )
}
