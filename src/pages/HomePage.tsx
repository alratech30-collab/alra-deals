import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  ArrowRight,
  ShieldCheck,
  DeviceMobile,
  TShirt,
  GameController,
  House,
  Code,
  AirplaneTilt,
  MagnifyingGlass,
  type Icon,
} from '@phosphor-icons/react'
import type { Category } from '@/types'
import {
  getDeals,
  CATEGORIES,
} from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { useRealtime } from '@/hooks/useRealtime'
import { useMerchantMap } from '@/hooks/useMerchantMap'
import { DealCard } from '@/components/DealCard'
import { FeaturedDealBanner } from '@/components/FeaturedDealBanner'
import { SkeletonCard } from '@/components/SkeletonCard'
import { SectionHeading } from '@/components/SectionHeading'
import { Button, ButtonLink, Eyebrow } from '@/components/ui'
import { revealContainer, revealItem, viewportOnce, easeOutExpo } from '@/lib/motion'
import { formatCompact } from '@/lib/utils'

const categoryIcons: Record<Category, Icon> = {
  Tech: DeviceMobile,
  Fashion: TShirt,
  Gaming: GameController,
  Home: House,
  Software: Code,
  Travel: AirplaneTilt,
}

export function HomePage() {
  const merchants = useMerchantMap()
  const [rev, setRev] = useState(0)
  const deals = useAsync(getDeals, [rev])
  const [visibleTrending, setVisibleTrending] = useState(4)

  // Reflect pipeline-published deals live without a refresh.
  useRealtime('deals', () => setRev((v) => v + 1))

  const allDeals = deals.data ?? []

  const featuredDeals = useMemo(() => {
    const explicitlyFeatured = allDeals.filter((d) => d.featured)
    if (explicitlyFeatured.length > 0) {
      return explicitlyFeatured.sort((a, b) => b.dealScore - a.dealScore)
    }
    return [...allDeals].sort((a, b) => b.dealScore - a.dealScore)
  }, [allDeals])

  const trendingDeals = useMemo(() => {
    const explicitlyTrending = allDeals.filter((d) => d.trending)
    if (explicitlyTrending.length > 0) {
      return explicitlyTrending.sort((a, b) => b.clicks - a.clicks)
    }
    return [...allDeals].sort((a, b) => b.clicks - a.clicks)
  }, [allDeals])

  const topPicksList = useMemo(() => {
    return [...allDeals].sort((a, b) => b.dealScore - a.dealScore).slice(0, 6)
  }, [allDeals])

  const [lead, ...restFeatured] = featuredDeals
  const trendingList = trendingDeals
  const shownTrending = trendingList.slice(0, visibleTrending)

  return (
    <div>
      <Hero />
      <MerchantLogos />

      {/* Featured deals */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <SectionHeading
          eyebrow="Today's best"
          title="Featured deals"
          description="Hand-picked discounts ranked by value. Each one beats its own 90-day price history."
          action={
            <ButtonLink to="/search" variant="outline" size="sm" withIcon>
              See all
            </ButtonLink>
          }
        />

        <div className="mt-8 flex flex-col gap-6">
          {deals.loading && <SkeletonCard />}
          {lead && (
            <FeaturedDealBanner deal={lead} merchantName={merchants[lead.merchantId]} priority />
          )}
          {restFeatured.length > 0 && (
            <motion.div
              variants={revealContainer}
              initial="hidden"
              whileInView="visible"
              viewport={viewportOnce}
              className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
            >
              {restFeatured.map((deal) => (
                <DealCard key={deal.id} deal={deal} merchantName={merchants[deal.merchantId]} />
              ))}
            </motion.div>
          )}
        </div>
      </section>

      {/* Categories */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <SectionHeading
          eyebrow="Browse"
          title="Shop by category"
          description="Find price drops across every category you care about."
        />
        <motion.div
          variants={revealContainer}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
          className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6"
        >
          {CATEGORIES.map((category) => {
            const Glyph = categoryIcons[category]
            return (
              <motion.div key={category} variants={revealItem}>
                <Link
                  to={`/search?category=${category}`}
                  className="group flex flex-col items-center gap-3 rounded-xl border border-hairline bg-surface p-6 text-center shadow-[var(--shadow-card)] transition-[box-shadow,transform] duration-150 ease-out hover:shadow-[var(--shadow-card-hover)] active:scale-[0.96]"
                >
                  <span className="flex h-12 w-12 items-center justify-center rounded-lg bg-surface-2 text-fg-muted transition-colors group-hover:text-accent-deep dark:group-hover:text-accent">
                    <Glyph weight="regular" className="h-6 w-6" />
                  </span>
                  <span className="text-sm font-medium text-fg">{category}</span>
                </Link>
              </motion.div>
            )
          })}
        </motion.div>
      </section>

      {/* Trending feed */}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <SectionHeading
          eyebrow="Trending"
          title="Trending right now"
          description="The deals shoppers are clicking most this hour."
        />

        <motion.div
          variants={revealContainer}
          initial="hidden"
          whileInView="visible"
          viewport={viewportOnce}
          className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
        >
          {deals.loading
            ? Array.from({ length: 4 }).map((_, i) => <SkeletonCard key={i} />)
            : shownTrending.map((deal) => (
                <DealCard key={deal.id} deal={deal} merchantName={merchants[deal.merchantId]} />
              ))}
        </motion.div>

        {visibleTrending < trendingList.length && (
          <div className="mt-8 flex justify-center">
            <Button
              variant="outline"
              withIcon
              onClick={() => setVisibleTrending((v) => v + 4)}
            >
              Load more deals
            </Button>
          </div>
        )}
      </section>

      {/* Top picks ranked list */}
      <TopPicks deals={topPicksList} loading={deals.loading} merchants={merchants} />
    </div>
  )
}

function HeroSearch() {
  const [query, setQuery] = useState('')
  const navigate = useNavigate()

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    if (query.trim()) {
      navigate(`/search?q=${encodeURIComponent(query.trim())}`)
    }
  }

  return (
    <form onSubmit={handleSearch} className="relative w-full max-w-md mt-2">
      <div className="relative">
        <input
          type="text"
          placeholder="Search deals, products, brands..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-12 w-full rounded-xl border border-hairline bg-surface-2 pl-11 pr-24 text-sm text-fg placeholder:text-fg-subtle focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30"
        />
        <MagnifyingGlass className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-subtle" />
        <button
          type="submit"
          className="absolute right-1.5 top-1.5 h-9 rounded-lg bg-accent px-4 text-xs font-bold text-black hover:bg-accent-deep hover:text-white transition-colors active:scale-[0.97]"
        >
          Search
        </button>
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-xs text-fg-muted">
        <span className="text-fg-subtle">Popular:</span>
        <Link to="/search?q=iPhone" className="hover:text-accent font-medium transition-colors">iPhone</Link>
        <span className="text-hairline-strong">•</span>
        <Link to="/search?q=Laptops" className="hover:text-accent font-medium transition-colors">Laptops</Link>
        <span className="text-hairline-strong">•</span>
        <Link to="/search?q=Shoes" className="hover:text-accent font-medium transition-colors">Shoes</Link>
        <span className="text-hairline-strong">•</span>
        <Link to="/search?q=Headphones" className="hover:text-accent font-medium transition-colors">Headphones</Link>
      </div>
    </form>
  )
}

function Hero() {
  const stats = [
    { label: 'Deals verified today', value: '11' },
    { label: 'Average savings', value: '34%' },
    { label: 'Trusted retailers', value: '8' },
  ]
  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:py-16 md:py-24">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
        {/* Left Column: text + search */}
        <motion.div
          initial="hidden"
          animate="visible"
          variants={revealContainer}
          className="flex flex-col gap-5 animate-reveal"
        >
          <motion.div variants={revealItem}>
            <Eyebrow>
              <ShieldCheck weight="fill" className="h-3 w-3 text-accent" />
              Verified prices, updated hourly
            </Eyebrow>
          </motion.div>

          <motion.h1
            variants={revealItem}
            className="text-4xl font-bold leading-[1.08] tracking-tight text-fg sm:text-5xl lg:text-6xl"
          >
            Save more on the products you actually{' '}
            <span className="text-accent-deep dark:text-accent">want</span>.
          </motion.h1>

          <motion.p
            variants={revealItem}
            className="max-w-xl text-lg leading-relaxed text-fg-muted"
          >
            Hand-picked discounts checked against real price history, so you always know how much
            you save and exactly where to buy.
          </motion.p>

          <motion.div variants={revealItem}>
            <HeroSearch />
          </motion.div>

          <motion.div
            variants={revealItem}
            className="mt-4 flex flex-wrap gap-8 border-t border-hairline pt-6"
          >
            {stats.map((stat) => (
              <div key={stat.label} className="flex flex-col">
                <span className="nums text-2xl font-bold text-fg">{stat.value}</span>
                <span className="text-xs text-fg-subtle">{stat.label}</span>
              </div>
            ))}
          </motion.div>
        </motion.div>

        {/* Right Column: Visual illustration or spotlight deal */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.6, ease: easeOutExpo, delay: 0.15 }}
          className="hidden md:block"
        >
          <div className="relative rounded-2xl border border-hairline bg-surface-2 p-6 overflow-hidden shadow-xl">
            {/* Visual background decorations */}
            <div className="absolute top-0 right-0 -translate-y-12 translate-x-12 h-64 w-64 rounded-full bg-accent/5 blur-3xl" />
            <div className="absolute bottom-0 left-0 translate-y-12 -translate-x-12 h-64 w-64 rounded-full bg-blue/5 blur-3xl" />

            <div className="relative space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-accent-deep dark:text-accent">
                  Trending Spotlight
                </span>
                <span className="nums text-xs text-fg-subtle">Updated 2m ago</span>
              </div>

              {/* Mock product showcase card */}
              <div className="rounded-xl border border-hairline bg-surface p-4 shadow-sm relative group transition-transform duration-200 hover:scale-[1.01]">
                <div className="flex gap-4">
                  <div className="h-20 w-20 shrink-0 rounded-lg overflow-hidden border border-hairline bg-surface-2">
                    <img
                      src="https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=200&q=80"
                      alt="Headphones"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-col justify-between py-0.5 min-w-0 flex-1">
                    <div>
                      <h4 className="text-sm font-semibold text-fg truncate">
                        Sony WH-1000XM5 Wireless Headphones
                      </h4>
                      <p className="text-xs text-fg-subtle mt-0.5">Category: Electronics</p>
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="nums text-base font-bold text-fg">$298.00</span>
                      <span className="nums text-xs text-fg-subtle line-through">$398.00</span>
                      <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-black text-black">
                        -25%
                      </span>
                    </div>
                  </div>
                </div>

                {/* Price history drop indicator */}
                <div className="mt-4 pt-3 border-t border-hairline flex items-center justify-between text-xs text-fg-muted">
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-2 w-2 rounded-full bg-accent animate-pulse" />
                    <span>Lowest price in 90 days</span>
                  </div>
                  <Link
                    to="/search?q=Sony"
                    className="text-accent-deep dark:text-accent font-semibold hover:underline"
                  >
                    View deals →
                  </Link>
                </div>
              </div>

              {/* Deal Score explanation */}
              <div className="rounded-xl border border-hairline bg-surface p-4 shadow-sm flex items-center justify-between gap-4">
                <div className="space-y-1">
                  <h4 className="text-sm font-semibold text-fg">Deal Score: 94/100</h4>
                  <p className="text-xs text-fg-subtle">
                    Score is calculated based on historical pricing, merchant rating, and stock level.
                  </p>
                </div>
                <div className="flex items-center justify-center h-12 w-12 rounded-full border-2 border-accent/20 bg-accent/5 text-accent-deep dark:text-accent font-mono font-bold text-sm">
                  94
                </div>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}

function MerchantLogos() {
  const stores = [
    { name: 'Amazon', logo: 'https://logo.clearbit.com/amazon.com' },
    { name: 'Best Buy', logo: 'https://logo.clearbit.com/bestbuy.com' },
    { name: 'Walmart', logo: 'https://logo.clearbit.com/walmart.com' },
    { name: 'Target', logo: 'https://logo.clearbit.com/target.com' },
    { name: 'Nike', logo: 'https://logo.clearbit.com/nike.com' },
    { name: 'eBay', logo: 'https://logo.clearbit.com/ebay.com' },
  ]

  return (
    <section className="border-y border-hairline bg-surface/50 py-8">
      <div className="mx-auto max-w-6xl px-4 flex flex-col gap-4">
        <p className="text-center text-xs font-semibold uppercase tracking-[0.14em] text-fg-subtle">
          Price comparisons from top retailers
        </p>
        <div className="flex flex-wrap items-center justify-center gap-8 md:gap-16 mt-2 opacity-65 grayscale hover:opacity-100 hover:grayscale-0 transition-all duration-300">
          {stores.map((store) => (
            <div key={store.name} className="flex items-center gap-2">
              <img
                src={store.logo}
                alt={store.name}
                className="h-5 w-5 object-contain rounded-md bg-white p-0.5 shadow-sm border border-hairline"
                onError={(e) => {
                  (e.target as HTMLElement).style.display = 'none'
                }}
              />
              <span className="text-sm font-semibold text-fg-muted">{store.name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

function TopPicks({
  deals,
  loading,
  merchants,
}: {
  deals: import('@/types').Deal[]
  loading: boolean
  merchants: Record<string, string>
}) {
  const ranked = useMemo(() => deals.slice(0, 6), [deals])
  return (
    <section className="mx-auto max-w-6xl px-4 py-14">
      <SectionHeading
        eyebrow="Top rated"
        title="Today's top picks"
        description="The highest-value deals right now, ranked by our deal score."
      />
      <motion.ol
        variants={revealContainer}
        initial="hidden"
        whileInView="visible"
        viewport={viewportOnce}
        className="mt-8 flex flex-col gap-3"
      >
        {loading
          ? Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-20 animate-pulse rounded-xl border border-hairline bg-surface"
              />
            ))
          : ranked.map((deal, index) => (
              <motion.li key={deal.id} variants={revealItem}>
                <Link
                  to={`/deal/${deal.id}`}
                  className="group flex items-center gap-4 rounded-xl border border-hairline bg-surface p-4 shadow-[var(--shadow-card)] transition-[box-shadow,transform] duration-150 ease-out hover:shadow-[var(--shadow-card-hover)] active:scale-[0.99] sm:gap-6"
                >
                  <span className="nums w-8 shrink-0 text-center text-2xl font-bold text-fg-subtle">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <img
                    src={deal.productImage}
                    alt={deal.title}
                    loading="lazy"
                    className="hidden h-14 w-20 shrink-0 rounded-lg object-cover sm:block"
                  />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="text-xs font-medium text-fg-subtle">
                      {deal.category} / {merchants[deal.merchantId]}
                    </span>
                    <span className="truncate text-base font-semibold text-fg sm:text-lg">
                      {deal.title}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-4">
                    <span className="nums hidden rounded-md bg-accent/15 px-2.5 py-1 text-sm font-semibold text-accent-deep dark:text-accent sm:inline">
                      {deal.dealScore.toFixed(1)}
                    </span>
                    <span className="nums hidden text-sm text-fg-subtle sm:inline">
                      {formatCompact(deal.clicks)} clicks
                    </span>
                    <ArrowRight
                      weight="bold"
                      className="h-4 w-4 text-fg-subtle transition-transform duration-200 group-hover:translate-x-1 group-hover:text-fg"
                    />
                  </div>
                </Link>
              </motion.li>
            ))}
      </motion.ol>
    </section>
  )
}
