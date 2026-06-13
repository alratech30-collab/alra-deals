import { TrendDown } from '@phosphor-icons/react'
import { formatPrice, savingsAmount, discountPercent as calcDiscount, cn } from '@/lib/utils'

interface PriceComparisonBlockProps {
  originalPrice: number
  salePrice: number
  discountPercent: number
  size?: 'sm' | 'lg'
  className?: string
}

/** Original to Discounted to Savings breakdown. Mono numbers throughout. */
export function PriceComparisonBlock({
  originalPrice,
  salePrice,
  size = 'sm',
  className,
}: PriceComparisonBlockProps) {
  const saved = savingsAmount(originalPrice, salePrice)
  const computedDiscount = calcDiscount(originalPrice, salePrice)
  const large = size === 'lg'

  return (
    <div className={cn('flex flex-wrap items-end gap-x-5 gap-y-2', className)}>
      <div className="flex flex-col">
        <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
          Original
        </span>
        <span
          className={cn(
            'nums text-fg-subtle line-through',
            large ? 'text-lg' : 'text-sm',
          )}
        >
          {formatPrice(originalPrice)}
        </span>
      </div>

      <div className="flex flex-col">
        <span className="nums text-[10px] uppercase tracking-[0.16em] text-accent-deep dark:text-accent">
          Now
        </span>
        <span
          className={cn(
            'nums font-semibold text-fg',
            large ? 'text-4xl' : 'text-xl',
          )}
        >
          {formatPrice(salePrice)}
        </span>
      </div>

      <div className="flex flex-col">
        <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
          You save
        </span>
        <span
          className={cn(
            'inline-flex items-center gap-1 nums font-semibold text-accent-deep dark:text-accent',
            large ? 'text-lg' : 'text-sm',
          )}
        >
          <TrendDown weight="bold" className="h-4 w-4" />
          {formatPrice(saved)}
          <span className="text-fg-subtle">({computedDiscount}%)</span>
        </span>
      </div>
    </div>
  )
}
