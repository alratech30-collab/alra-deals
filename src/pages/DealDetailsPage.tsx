import { useParams, Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { useState, useEffect } from 'react'
import {
  ArrowLeft,
  ArrowSquareOut,
  CheckCircle,
  XCircle,
  Sparkle,
  Storefront,
  ShieldCheck,
  BookmarkSimple,
  ArrowsLeftRight,
} from '@phosphor-icons/react'
import { getDealById, getMerchantById, getRelatedDeals, getPriceHistory, type PricePoint } from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { useMerchantMap } from '@/hooks/useMerchantMap'
import { DealScoreMeter } from '@/components/DealScoreMeter'
import { PriceComparisonBlock } from '@/components/PriceComparisonBlock'
import { CountdownTimer } from '@/components/CountdownTimer'
import { DealCard } from '@/components/DealCard'
import { SectionHeading } from '@/components/SectionHeading'
import { Bezel, Badge, Eyebrow, Skeleton } from '@/components/ui'
import { resolveDealBuyUrl } from '@/lib/dealLinks'
import { formatDate, formatNumber, formatPrice, cn, discountPercent as calcDiscount } from '@/lib/utils'
import { revealContainer, viewportOnce } from '@/lib/motion'
import { useWatchlist } from '@/context/WatchlistContext'
import { useComparison } from '@/context/ComparisonContext'
import { useAuth } from '@/context/AuthContext'
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'

export function DealDetailsPage() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const { toggleSave, isSaved } = useWatchlist()
  const { addToCompare, removeFromCompare, isComparing } = useComparison()
  const deal = useAsync(() => getDealById(id), [id])
  const merchant = useAsync(
    () => (deal.data ? getMerchantById(deal.data.merchantId) : Promise.resolve(undefined)),
    [deal.data?.merchantId],
  )
  const related = useAsync(() => getRelatedDeals(id), [id])
  const merchants = useMerchantMap()

  const handleBookmark = () => {
    if (deal.data) void toggleSave(deal.data.id)
  }

  const handleCompare = () => {
    if (deal.data) {
      if (isComparing(deal.data.id)) {
        removeFromCompare(deal.data.id)
      } else {
        addToCompare(deal.data)
      }
    }
  }

  if (deal.loading) return <DealDetailsSkeleton />

  if (!deal.data) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-4 px-4 py-32 text-center">
        <h1 className="font-serif text-3xl text-fg">Deal not found</h1>
        <p className="text-fg-muted">This listing may have expired or been removed.</p>
        <Link to="/search" className="text-accent-deep underline dark:text-accent">
          Browse active deals
        </Link>
      </div>
    )
  }

  const d = deal.data
  const buyUrl = resolveDealBuyUrl(d, merchant.data)
  const computedDiscount = calcDiscount(d.originalPrice, d.salePrice)

  return (
    <article className="mx-auto max-w-6xl px-4 py-10">
      <Link
        to="/search"
        className="mb-8 inline-flex items-center gap-2 text-sm text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft weight="regular" className="h-4 w-4" />
        Back to deals
      </Link>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
        {/* Left: media + story */}
        <div className="flex flex-col gap-8">
          <Bezel coreClassName="overflow-hidden">
            <div className="relative aspect-[16/10] overflow-hidden">
              <img src={d.productImage} alt={d.title} className="h-full w-full object-cover" />
              <div className="absolute left-4 top-4 flex items-center gap-2">
                <span className="rounded-md bg-accent px-3 py-1.5 nums text-sm font-bold text-black shadow-sm">
                  -{computedDiscount}%
                </span>
                {d.trending && (
                  <Badge tone="blue" className="bg-surface/90 backdrop-blur-sm">
                    <Sparkle weight="fill" className="h-3 w-3" />
                    Trending
                  </Badge>
                )}
              </div>
            </div>
          </Bezel>

          <div className="flex flex-col gap-4">
            <Eyebrow>
              <Sparkle weight="fill" className="h-3 w-3 text-accent" />
              Why it's a good deal
            </Eyebrow>
            <Bezel coreClassName="p-6">
              <p className="text-lg leading-relaxed text-fg">{d.aiExplanation}</p>
            </Bezel>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Bezel coreClassName="p-6">
              <h3 className="mb-4 flex items-center gap-2 font-serif text-lg text-fg">
                <CheckCircle weight="fill" className="h-5 w-5 text-accent" />
                What works
              </h3>
              <ul className="flex flex-col gap-3">
                {d.pros.map((pro) => (
                  <li key={pro} className="flex items-start gap-2 text-sm text-fg-muted">
                    <CheckCircle weight="regular" className="mt-0.5 h-4 w-4 shrink-0 text-accent" />
                    {pro}
                  </li>
                ))}
              </ul>
            </Bezel>
            <Bezel coreClassName="p-6">
              <h3 className="mb-4 flex items-center gap-2 font-serif text-lg text-fg">
                <XCircle weight="fill" className="h-5 w-5 text-fg-subtle" />
                Worth noting
              </h3>
              <ul className="flex flex-col gap-3">
                {d.cons.map((con) => (
                  <li key={con} className="flex items-start gap-2 text-sm text-fg-muted">
                    <XCircle weight="regular" className="mt-0.5 h-4 w-4 shrink-0 text-fg-subtle" />
                    {con}
                  </li>
                ))}
              </ul>
            </Bezel>
          </div>

          <Bezel coreClassName="p-6">
            <h3 className="mb-4 font-serif text-lg text-fg">30-Day Price Drop Trend</h3>
            <div className="h-64 w-full bg-shell/30 rounded-xl border border-hairline p-3">
              <PriceHistoryChart dealId={d.id} originalPrice={d.originalPrice} />
            </div>
          </Bezel>

          <Bezel coreClassName="p-6">
            <h3 className="mb-2 font-serif text-lg text-fg">About this product</h3>
            <p className="text-sm leading-relaxed text-fg-muted">{d.description}</p>
          </Bezel>
        </div>

        {/* Right: sticky buy panel */}
        <div className="flex flex-col gap-6 lg:sticky lg:top-24 lg:self-start">
          <Bezel coreClassName="flex flex-col gap-5 p-6">
            <span className="nums text-[11px] uppercase tracking-[0.18em] text-fg-subtle">
              {d.category}
            </span>
            <h1 className="font-serif text-2xl leading-tight text-fg">{d.title}</h1>

            <div className="flex items-center justify-between gap-4 border-y border-hairline py-5">
              <PriceComparisonBlock
                originalPrice={d.originalPrice}
                salePrice={d.salePrice}
                discountPercent={computedDiscount}
              />
              <DealScoreMeter score={d.dealScore} size={104} strokeWidth={8} />
            </div>

            <div className="flex items-center justify-between">
              <span className="nums text-xs uppercase tracking-[0.14em] text-fg-subtle">
                Offer ends in
              </span>
              <CountdownTimer expiresAt={d.expiresAt} variant="inline" />
            </div>

            <a
              href={buyUrl || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex w-full items-center justify-center gap-2 rounded-lg bg-accent px-6 py-4 text-base font-bold text-black transition-colors hover:bg-accent-deep hover:text-white active:scale-[0.99]"
            >
              Buy now at {merchant.data?.name ?? 'merchant'}
              <ArrowSquareOut
                weight="bold"
                className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
              />
            </a>
            <span className="flex items-center justify-center gap-1.5 text-center text-xs text-fg-subtle">
              <ShieldCheck weight="fill" className="h-3.5 w-3.5 text-accent-deep dark:text-accent" />
              Secure checkout at the merchant
            </span>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                onClick={handleCompare}
                className={cn(
                  "flex items-center justify-center gap-2 rounded-lg border py-3 text-sm font-semibold transition-colors cursor-pointer",
                  isComparing(d.id)
                    ? "border-accent/40 bg-accent/15 text-accent-deep dark:text-accent"
                    : "border-hairline bg-shell text-fg-muted hover:text-fg"
                )}
              >
                <ArrowsLeftRight weight={isComparing(d.id) ? "bold" : "regular"} className="h-4 w-4" />
                {isComparing(d.id) ? 'Comparing' : 'Compare'}
              </button>
              {user && (
                <button
                  type="button"
                  onClick={handleBookmark}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg border py-3 text-sm font-semibold transition-colors cursor-pointer",
                    isSaved(d.id)
                      ? "border-accent/40 bg-accent/15 text-accent-deep dark:text-accent"
                      : "border-hairline bg-shell text-fg-muted hover:text-fg"
                  )}
                >
                  <BookmarkSimple weight={isSaved(d.id) ? "fill" : "regular"} className="h-4 w-4" />
                  {isSaved(d.id) ? 'Saved' : 'Watchlist'}
                </button>
              )}
            </div>
          </Bezel>

          {merchant.data && (
            <Bezel coreClassName="flex flex-col gap-4 p-6">
              <div className="flex items-center gap-3">
                <img
                  src={merchant.data.logo}
                  alt={merchant.data.name}
                  className="h-12 w-12 rounded-xl object-cover"
                />
                <div className="flex flex-col">
                  <span className="flex items-center gap-1.5 font-medium text-fg">
                    {merchant.data.name}
                    {merchant.data.verified && (
                      <ShieldCheck weight="fill" className="h-4 w-4 text-accent" />
                    )}
                  </span>
                  <span className="nums text-xs text-fg-subtle">
                    Rating {merchant.data.rating} / 5
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 border-t border-hairline pt-4">
                <MiniStat label="Active deals" value={formatNumber(merchant.data.activeDeals)} />
                <MiniStat label="Member since" value={formatDate(merchant.data.joinedAt)} />
              </div>
              <span className="inline-flex items-center gap-1.5 text-sm text-fg-muted">
                <Storefront weight="regular" className="h-4 w-4" />
                {merchant.data.category} partner
              </span>
            </Bezel>
          )}
        </div>
      </div>

      {/* Related */}
      <section className="mt-16">
        <SectionHeading eyebrow="Keep browsing" title="Related deals" />
        <motion.div
          variants={revealContainer}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
          className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {(related.data ?? []).map((rd) => (
            <DealCard key={rd.id} deal={rd} merchantName={merchants[rd.merchantId]} />
          ))}
        </motion.div>
      </section>
    </article>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="nums text-sm font-semibold text-fg">{value}</span>
      <span className="nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle">{label}</span>
    </div>
  )
}

function DealDetailsSkeleton() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Skeleton className="mb-8 h-5 w-28" />
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1.4fr_1fr]">
        <div className="flex flex-col gap-8">
          <Skeleton className="aspect-[16/10] w-full rounded-2xl" />
          <Skeleton className="h-40 w-full rounded-2xl" />
        </div>
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    </div>
  )
}

function PriceHistoryChart({ dealId, originalPrice }: { dealId: string; originalPrice: number }) {
  const [history, setHistory] = useState<PricePoint[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getPriceHistory(dealId)
      .then(setHistory)
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [dealId])

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center text-xs text-fg-subtle animate-pulse">
        Analyzing price records...
      </div>
    )
  }

  const maxPrice = history.length > 0 ? Math.max(...history.map((pt) => pt.price)) : originalPrice

  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={history} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
        <defs>
          <linearGradient id="colorPriceDetail" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--color-accent)" stopOpacity={0.25} />
            <stop offset="95%" stopColor="var(--color-accent)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-hairline)" vertical={false} />
        <XAxis
          dataKey="date"
          stroke="var(--color-fg-muted)"
          fontSize={10}
          tickLine={false}
          axisLine={false}
          dy={10}
        />
        <YAxis
          domain={['auto', maxPrice]}
          stroke="var(--color-fg-muted)"
          fontSize={10}
          tickLine={false}
          axisLine={false}
          tickFormatter={(v) => `$${v}`}
        />
        <Tooltip
          contentStyle={{
            backgroundColor: 'var(--color-surface)',
            borderColor: 'var(--color-hairline)',
            borderRadius: '12px',
            fontSize: '12px',
            fontFamily: 'var(--font-mono)',
          }}
          labelFormatter={(label) => `Date: ${label}`}
          formatter={(value) => [`${formatPrice(Number(value))}`, 'Price']}
        />
        <Area
          type="monotone"
          dataKey="price"
          stroke="var(--color-accent)"
          strokeWidth={2}
          fillOpacity={1}
          fill="url(#colorPriceDetail)"
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
