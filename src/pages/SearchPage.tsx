import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { MagnifyingGlass, SlidersHorizontal, X } from '@phosphor-icons/react'
import type { Category, Deal, DealQuery } from '@/types'
import { searchDeals, getMerchants, getSearchSuggestions, CATEGORIES } from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { DealCard } from '@/components/DealCard'
import { SkeletonCard } from '@/components/SkeletonCard'
import { Eyebrow, Input, Select, CategoryPill } from '@/components/ui'
import { revealContainer, viewportOnce, easeOutExpo } from '@/lib/motion'

const sortOptions = [
  { label: 'Highest deal score', value: 'score' },
  { label: 'Biggest discount', value: 'discount' },
  { label: 'Newest', value: 'newest' },
  { label: 'Price: low to high', value: 'price-low' },
  { label: 'Price: high to low', value: 'price-high' },
]

const discountOptions = [
  { label: 'Any discount', value: '0' },
  { label: '20% or more', value: '20' },
  { label: '30% or more', value: '30' },
  { label: '40% or more', value: '40' },
]

// Render results in pages to keep large catalogs snappy (filtering still runs
// across the full set in api.ts; this only caps how many cards are mounted).
const PAGE_SIZE = 24

export function SearchPage() {
  const [params, setParams] = useSearchParams()
  const merchantsState = useAsync(getMerchants, [])
  const merchants = merchantsState.data ?? []

  const initialCategory = (params.get('category') as Category | null) ?? 'All'
  const [term, setTerm] = useState(params.get('q') ?? '')
  const [debouncedTerm, setDebouncedTerm] = useState(term)
  const [category, setCategory] = useState<Category | 'All'>(initialCategory)
  const [minDiscount, setMinDiscount] = useState(0)
  const [maxPrice, setMaxPrice] = useState(2500)
  const [merchantId, setMerchantId] = useState('')
  const [sort, setSort] = useState<DealQuery['sort']>('score')
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const wrapRef = useRef<HTMLDivElement | null>(null)

  // Debounce the typed term.
  useEffect(() => {
    const id = setTimeout(() => setDebouncedTerm(term), 220)
    return () => clearTimeout(id)
  }, [term])

  // Keep the category query param in sync for shareable URLs.
  useEffect(() => {
    const next = new URLSearchParams(params)
    if (category === 'All') next.delete('category')
    else next.set('category', category)
    if (term) next.set('q', term)
    else next.delete('q')
    setParams(next, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, debouncedTerm])

  const query: DealQuery = useMemo(
    () => ({
      search: debouncedTerm || undefined,
      category,
      minDiscount: minDiscount || undefined,
      maxPrice,
      merchantId: merchantId || undefined,
      sort,
    }),
    [debouncedTerm, category, minDiscount, maxPrice, merchantId, sort],
  )

  const results = useAsync(() => searchDeals(query), [query])
  const suggestions = useAsync(() => getSearchSuggestions(term), [term])
  const merchantName = (id: string) => merchants.find((m) => m.id === id)?.name

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setShowSuggestions(false)
      }
    }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [])

  const deals: Deal[] = results.data ?? []
  const visibleDeals = deals.slice(0, visibleCount)

  // Reset paging whenever a new result set arrives (filter/search/sort change).
  const [prevResultsData, setPrevResultsData] = useState<unknown>(null)
  if (results.data !== prevResultsData) {
    setPrevResultsData(results.data)
    setVisibleCount(PAGE_SIZE)
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="flex flex-col gap-3">
        <Eyebrow>Search</Eyebrow>
        <h1 className="text-3xl font-bold tracking-tight text-fg sm:text-4xl">Find your next deal</h1>
        <p className="max-w-xl text-fg-muted">
          Filter by category, discount, price, and merchant to find the biggest savings.
        </p>
      </div>

      {/* Search bar with autocomplete */}
      <div ref={wrapRef} className="relative mt-8">
        <Input
          value={term}
          onChange={(e) => {
            setTerm(e.target.value)
            setShowSuggestions(true)
          }}
          onFocus={() => setShowSuggestions(true)}
          placeholder="Search laptops, sneakers, rail passes"
          leftIcon={<MagnifyingGlass weight="regular" className="h-4 w-4" />}
          rightSlot={
            term ? (
              <button type="button" onClick={() => setTerm('')} aria-label="Clear">
                <X weight="bold" className="h-4 w-4" />
              </button>
            ) : undefined
          }
          className="h-13 text-base"
        />
        <AnimatePresence>
          {showSuggestions && term && (suggestions.data?.length ?? 0) > 0 && (
            <motion.ul
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: easeOutExpo }}
              className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl border border-hairline bg-surface p-2 shadow-[var(--shadow-card-hover)]"
            >
              {suggestions.data?.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => {
                      setTerm(s)
                      setShowSuggestions(false)
                    }}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm text-fg-muted transition-colors hover:bg-shell hover:text-fg"
                  >
                    <MagnifyingGlass weight="regular" className="h-4 w-4 text-fg-subtle" />
                    {s}
                  </button>
                </li>
              ))}
            </motion.ul>
          )}
        </AnimatePresence>
      </div>

      {/* Category pills */}
      <div className="mt-6 flex flex-wrap gap-2">
        <CategoryPill label="All" active={category === 'All'} onClick={() => setCategory('All')} />
        {CATEGORIES.map((c) => (
          <CategoryPill
            key={c}
            label={c}
            active={category === c}
            onClick={() => setCategory(c)}
          />
        ))}
      </div>

      {/* Filter bar */}
      <div className="mt-6 grid grid-cols-1 gap-3 rounded-xl border border-hairline bg-surface p-4 shadow-[var(--shadow-card)] sm:grid-cols-2 lg:grid-cols-4">
        <div className="flex flex-col gap-1.5">
          <label className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
            Discount
          </label>
          <Select
            options={discountOptions}
            value={String(minDiscount)}
            onChange={(e) => setMinDiscount(Number(e.target.value))}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
            Merchant
          </label>
          <Select
            options={[
              { label: 'All merchants', value: '' },
              ...merchants.map((m) => ({ label: m.name, value: m.id })),
            ]}
            value={merchantId}
            onChange={(e) => setMerchantId(e.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="nums flex items-center justify-between text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
            Max price
            <span className="text-fg">${maxPrice}</span>
          </label>
          <input
            type="range"
            min={50}
            max={2500}
            step={50}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
            className="mt-3 h-1 w-full cursor-pointer appearance-none rounded-full bg-hairline-strong accent-accent"
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
            Sort by
          </label>
          <Select
            options={sortOptions}
            value={sort}
            onChange={(e) => setSort(e.target.value as DealQuery['sort'])}
          />
        </div>
      </div>

      {/* Results */}
      <div className="mt-8 flex items-center justify-between">
        <span className="inline-flex items-center gap-2 nums text-sm text-fg-muted">
          <SlidersHorizontal weight="regular" className="h-4 w-4" />
          {results.loading ? 'Searching' : `${deals.length} deals`}
        </span>
      </div>

      {results.loading ? (
        <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      ) : deals.length === 0 ? (
        <div className="mt-16 flex flex-col items-center gap-3 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-xl border border-hairline bg-surface text-fg-subtle">
            <MagnifyingGlass weight="light" className="h-6 w-6" />
          </span>
          <h3 className="text-xl font-semibold text-fg">No deals match those filters</h3>
          <p className="text-sm text-fg-muted">Try widening the price range or clearing the search.</p>
        </div>
      ) : (
        <>
          <motion.div
            variants={revealContainer}
            initial="hidden"
            whileInView="visible"
            viewport={viewportOnce}
            className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {visibleDeals.map((deal) => (
              <DealCard key={deal.id} deal={deal} merchantName={merchantName(deal.merchantId)} />
            ))}
          </motion.div>
          {deals.length > visibleCount && (
            <div className="mt-10 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + PAGE_SIZE)}
                className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-surface px-5 py-2.5 text-sm font-medium text-fg shadow-[var(--shadow-card)] transition-colors hover:bg-shell"
              >
                Load more
                <span className="nums text-fg-subtle">
                  ({visibleCount} / {deals.length})
                </span>
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
