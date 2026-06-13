import { useEffect, useState, useMemo } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, ArrowsLeftRight, ArrowSquareOut } from '@phosphor-icons/react'
import { useComparison } from '@/context/ComparisonContext'
import { getPriceHistory, getMerchants, type PricePoint } from '@/lib/api'
import type { Merchant } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { formatPrice, cn, discountPercent as calcDiscount } from '@/lib/utils'
import { ResponsiveContainer, AreaChart, Area, YAxis, Tooltip, XAxis } from 'recharts'
import { Badge, Bezel } from './ui'

interface ComparisonModalProps {
  open: boolean
  onClose: () => void
}

export function ComparisonModal({ open, onClose }: ComparisonModalProps) {
  const { selectedDeals, removeFromCompare } = useComparison()
  const merchantsState = useAsync(getMerchants, [])

  const merchantMap = useMemo(() => {
    const map = new Map<string, Merchant>()
    const list = merchantsState.data ?? []
    list.forEach((m) => map.set(m.id, m))
    return map
  }, [merchantsState.data])
  const [histories, setHistories] = useState<Record<string, PricePoint[]>>({})
  const [loadingHistory, setLoadingHistory] = useState(false)

  // Sort compared deals by dealScore in descending order so the best deal is shown first
  const sortedDeals = [...selectedDeals].sort((a, b) => b.dealScore - a.dealScore)

  useEffect(() => {
    let active = true
    if (open && selectedDeals.length > 0) {
      Promise.resolve().then(() => {
        if (active) setLoadingHistory(true)
      })

      Promise.all(
        selectedDeals.map(async (d) => {
          try {
            const h = await getPriceHistory(d.id)
            return { id: d.id, history: h }
          } catch {
            return { id: d.id, history: [] }
          }
        })
      )
        .then((res) => {
          if (!active) return
          const map: Record<string, PricePoint[]> = {}
          res.forEach((item) => {
            map[item.id] = item.history
          })
          setHistories(map)
          setLoadingHistory(false)
        })
        .catch(() => {
          if (active) setLoadingHistory(false)
        })
    }
    return () => {
      active = false
    }
  }, [open, selectedDeals])

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') onClose()
    }
    if (open) window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [open, onClose])

  if (!open) return null

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 md:p-6 overflow-hidden">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="absolute inset-0 bg-black/65 backdrop-blur-md"
        />

        {/* Modal content container */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.99 }}
          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 flex max-h-[92vh] w-full max-w-6xl flex-col rounded-2xl border border-hairline bg-surface shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-hairline p-5">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent-deep dark:text-accent">
                <ArrowsLeftRight weight="bold" className="h-5 w-5" />
              </span>
              <div>
                <h2 className="font-serif text-xl text-fg">Compare Products & Deals</h2>
                <p className="text-xs text-fg-subtle">
                  Analyses and price trends sorted by our Deal Score.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="flex h-8 w-8 items-center justify-center rounded-full border border-hairline bg-shell text-fg-muted transition-colors hover:text-fg"
            >
              <X weight="bold" className="h-4 w-4" />
            </button>
          </div>

          {/* Side-by-side Grid Body */}
          <div className="flex-1 overflow-y-auto p-6 scrollbar-thin">
            {sortedDeals.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center text-fg-muted">
                <p>No products selected for comparison.</p>
              </div>
            ) : (
              <div
                className="grid gap-6 items-start"
                style={{
                  gridTemplateColumns: `repeat(${sortedDeals.length}, minmax(240px, 1fr))`,
                }}
              >
                {sortedDeals.map((deal) => {
                  const merchantObj = merchantMap.get(deal.merchantId)
                  const merchantName = merchantObj?.name || 'Merchant'
                  const merchantLogo = merchantObj?.logo
                  const history = histories[deal.id] || []
                  const maxPrice = history.length > 0 ? Math.max(...history.map((pt) => pt.price)) : deal.originalPrice

                  return (
                    <Bezel
                      key={deal.id}
                      className="border border-hairline relative"
                      coreClassName="flex flex-col gap-5 p-5 relative"
                    >
                      {/* Remove floating button */}
                      <button
                        type="button"
                        onClick={() => removeFromCompare(deal.id)}
                        className="absolute right-3 top-3 rounded-full p-1 bg-shell border border-hairline text-fg-muted hover:text-danger transition-colors z-20"
                        title="Remove from comparison"
                      >
                        <X weight="bold" className="h-3.5 w-3.5" />
                      </button>

                      {/* Header Item */}
                      <div className="space-y-3 pt-2">
                        <div className="aspect-[16/10] overflow-hidden rounded-xl bg-surface-2 border border-hairline">
                          <img
                            src={deal.productImage}
                            alt={deal.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div>
                          <span className="nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle">
                            {deal.category}
                          </span>
                          <h3 className="font-serif text-base font-semibold leading-snug text-fg line-clamp-2 min-h-[44px]">
                            {deal.title}
                          </h3>
                        </div>
                      </div>

                      {/* Score Value Block */}
                      <div className="border-t border-hairline pt-4 flex items-center justify-between">
                        <div className="flex flex-col">
                          <span className="nums text-[10px] uppercase tracking-[0.12em] text-fg-subtle">
                            Deal Score
                          </span>
                          <span className="nums text-2xl font-black text-fg">
                            {deal.dealScore.toFixed(0)}
                            <span className="text-xs text-fg-muted font-normal">/100</span>
                          </span>
                        </div>
                        <Badge
                          tone={
                            deal.dealScore >= 80 ? 'accent' : deal.dealScore >= 50 ? 'blue' : 'neutral'
                          }
                          mono
                        >
                          {deal.dealScore >= 80 ? 'EXCELLENT' : deal.dealScore >= 50 ? 'GOOD' : 'FAIR'}
                        </Badge>
                      </div>

                      {/* Price Comparison Block */}
                      <div className="border-t border-hairline pt-4 flex items-center justify-between">
                        <div className="flex flex-col">
                          <span className="nums text-[10px] uppercase tracking-[0.12em] text-fg-subtle mb-0.5">
                            Price & Markdown
                          </span>
                          <div className="flex items-baseline gap-2">
                            <span className="nums text-xl font-bold text-fg">
                              {formatPrice(deal.salePrice)}
                            </span>
                            <span className="nums text-xs text-fg-subtle line-through">
                              {formatPrice(deal.originalPrice)}
                            </span>
                          </div>
                        </div>
                        <span className="rounded bg-accent px-2 py-0.5 text-xs font-black text-black">
                          -{calcDiscount(deal.originalPrice, deal.salePrice)}%
                        </span>
                      </div>

                      {/* Recharts Price History sparkline */}
                      <div className="border-t border-hairline pt-4">
                        <span className="nums text-[10px] uppercase tracking-[0.12em] text-fg-subtle block mb-2">
                          30-Day Price Drop Trend
                        </span>
                        <div className="h-28 w-full bg-shell/30 rounded-xl border border-hairline p-2">
                          {loadingHistory ? (
                            <div className="h-full w-full flex items-center justify-center text-[10px] text-fg-subtle animate-pulse">
                              Loading history...
                            </div>
                          ) : history.length > 0 ? (
                            <ResponsiveContainer width="100%" height="100%">
                              <AreaChart data={history} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                                <defs>
                                  <linearGradient id={`colorPrice-${deal.id}`} x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.25} />
                                    <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0} />
                                  </linearGradient>
                                </defs>
                                <XAxis dataKey="date" hide />
                                <YAxis domain={['auto', maxPrice]} hide />
                                <Tooltip
                                  contentStyle={{
                                    backgroundColor: 'var(--color-surface)',
                                    borderColor: 'var(--color-hairline)',
                                    borderRadius: '8px',
                                    fontSize: '10px',
                                    fontFamily: 'var(--font-mono)',
                                  }}
                                  labelFormatter={(label) => `Date: ${label}`}
                                  formatter={(value) => [`${formatPrice(Number(value))}`, 'Price']}
                                />
                                <Area
                                  type="monotone"
                                  dataKey="price"
                                  stroke="var(--color-accent)"
                                  strokeWidth={1.5}
                                  fillOpacity={1}
                                  fill={`url(#colorPrice-${deal.id})`}
                                />
                              </AreaChart>
                            </ResponsiveContainer>
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-[10px] text-fg-subtle italic">
                              No history available
                            </div>
                          )}
                        </div>
                      </div>

                      {/* AI explanation */}
                      <div className="border-t border-hairline pt-4 space-y-1">
                        <span className="nums text-[10px] uppercase tracking-[0.12em] text-fg-subtle block">
                          AI Editorial Rating
                        </span>
                        <p className="text-xs text-fg-muted leading-relaxed line-clamp-3">
                          {deal.aiExplanation}
                        </p>
                      </div>

                      {/* Pros & Cons */}
                      <div className="border-t border-hairline pt-4 space-y-3 flex-1 flex flex-col justify-between">
                        <div className="space-y-2.5">
                          <div>
                            <span className="text-[10px] font-bold text-accent-deep dark:text-accent uppercase tracking-wider block mb-1">
                              ✓ Pros
                            </span>
                            <ul className="space-y-1.5">
                              {deal.pros.slice(0, 2).map((pro, index) => (
                                <li key={index} className="text-[11px] text-fg-muted leading-snug pl-2 border-l border-accent/30">
                                  {pro}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div>
                            <span className="text-[10px] font-bold text-fg-subtle uppercase tracking-wider block mb-1">
                              ✗ Worth Noting
                            </span>
                            <ul className="space-y-1.5">
                              {deal.cons.length > 0 ? (
                                deal.cons.slice(0, 2).map((con, index) => (
                                  <li key={index} className="text-[11px] text-fg-muted leading-snug pl-2 border-l border-hairline-strong">
                                    {con}
                                  </li>
                                ))
                              ) : (
                                <li className="text-[11px] text-fg-subtle italic pl-2 border-l border-hairline">
                                  No notable issues
                                </li>
                              )}
                            </ul>
                          </div>
                        </div>

                        {/* Stock & Merchant metadata */}
                        <div className="pt-4 border-t border-hairline flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {merchantLogo && (
                              <img
                                src={merchantLogo}
                                alt={merchantName}
                                className="h-4.5 w-4.5 object-contain rounded bg-white p-0.5"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none'
                                }}
                              />
                            )}
                            <span className="font-semibold text-xs text-fg truncate">
                              {merchantName}
                            </span>
                          </div>
                          <span
                            className={cn(
                              'text-[10px] font-bold rounded-full px-2 py-0.5',
                              deal.stock_status === 'in_stock'
                                ? 'bg-accent/15 text-accent-deep dark:text-accent'
                                : 'bg-danger/15 text-danger'
                            )}
                          >
                            {deal.stock_status === 'in_stock' ? 'In Stock' : 'Out of Stock'}
                          </span>
                        </div>
                      </div>

                      {/* Buy action button */}
                      <a
                        href={deal.affiliateUrl || '#'}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-accent py-3 text-xs font-bold text-black transition-colors hover:bg-accent-deep hover:text-white"
                      >
                        Buy Now
                        <ArrowSquareOut weight="bold" className="h-3.5 w-3.5" />
                      </a>
                    </Bezel>
                  )
                })}
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  )
}
