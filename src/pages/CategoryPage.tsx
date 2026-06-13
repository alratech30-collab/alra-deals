import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Funnel, X, Star, CaretRight, ArrowLeft } from '@phosphor-icons/react'
import { getDeals, getCategories } from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { DealCard } from '@/components/DealCard'
import { SkeletonCard } from '@/components/SkeletonCard'
import { Eyebrow, CategoryPill } from '@/components/ui'
import { SeoTags } from '@/components/SeoTags'
import { cn } from '@/lib/utils'
import { revealContainer, viewportOnce } from '@/lib/motion'

const PAGE_SIZE = 12

export function CategoryPage() {
  const { parentSlug, subSlug } = useParams<{ parentSlug: string; subSlug: string }>()

  // 1. Fetch category tree
  const categoriesState = useAsync(() => getCategories(false), [])
  const categories = useMemo(() => categoriesState.data ?? [], [categoriesState.data])

  // Resolve active categories
  const parentCat = useMemo(() => {
    return categories.find((c) => c.slug === parentSlug)
  }, [categories, parentSlug])

  const currentCat = useMemo(() => {
    if (!parentCat) return undefined
    if (!subSlug) return parentCat
    return parentCat.children?.find((c) => c.slug === subSlug)
  }, [parentCat, subSlug])

  // 2. Fetch all deals for this category
  // Using the slug as the category filter. If parentCat, we pass parentSlug.
  const activeQueryCategory = currentCat?.slug ?? parentSlug ?? ''
  const dealsState = useAsync(() => getDeals({ category: activeQueryCategory }), [activeQueryCategory])
  const allDeals = useMemo(() => dealsState.data ?? [], [dealsState.data])

  // 3. Dynamic Filter States
  const [selectedSubs, setSelectedSubs] = useState<string[]>([])
  const [selectedBrands, setSelectedBrands] = useState<string[]>([])
  const [selectedStock, setSelectedStock] = useState<string[]>([])
  const [minPrice, setMinPrice] = useState<number | ''>('')
  const [maxPrice, setMaxPrice] = useState<number | ''>('')
  const [minRating, setMinRating] = useState<number | null>(null)
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE)
  const [showMobileFilters, setShowMobileFilters] = useState(false)

  // 4. Derive unique filter options from active deals list
  const filterOptions = useMemo(() => {
    const brands = new Set<string>()
    let maxDealPrice = 0
    let minDealPrice = Infinity

    allDeals.forEach((d) => {
      if (d.brand) brands.add(d.brand)
      if (d.salePrice > maxDealPrice) maxDealPrice = d.salePrice
      if (d.salePrice < minDealPrice) minDealPrice = d.salePrice
    })

    return {
      brands: Array.from(brands).sort(),
      minPossiblePrice: minDealPrice === Infinity ? 0 : Math.floor(minDealPrice),
      maxPossiblePrice: maxDealPrice === 0 ? 1000 : Math.ceil(maxDealPrice),
    }
  }, [allDeals])

  // 5. Apply filters client-side
  const filteredDeals = useMemo(() => {
    return allDeals.filter((d) => {
      // Subcategory filter (if parent page)
      if (selectedSubs.length > 0) {
        const match =
          (d.subcategory_id && selectedSubs.includes(d.subcategory_id)) ||
          (d.category_id && selectedSubs.includes(d.category_id))
        if (!match) return false
      }

      // Brand filter
      if (selectedBrands.length > 0) {
        if (!d.brand || !selectedBrands.includes(d.brand)) return false
      }

      // Stock filter
      if (selectedStock.length > 0) {
        if (!d.stock_status || !selectedStock.includes(d.stock_status)) return false
      }

      // Price filter
      if (minPrice !== '') {
        if (d.salePrice < Number(minPrice)) return false
      }
      if (maxPrice !== '') {
        if (d.salePrice > Number(maxPrice)) return false
      }

      // Rating filter
      if (minRating !== null) {
        if (d.rating === undefined || d.rating < minRating) return false
      }

      return true
    })
  }, [allDeals, selectedSubs, selectedBrands, selectedStock, minPrice, maxPrice, minRating])

  const displayedDeals = useMemo(() => {
    return filteredDeals.slice(0, visibleCount)
  }, [filteredDeals, visibleCount])

  // Loading skeleton helper
  const isLoading = categoriesState.loading || dealsState.loading

  if (!isLoading && !parentCat) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-32 text-center">
        <h2 className="text-2xl font-bold text-fg">Category Not Found</h2>
        <p className="mt-2 text-fg-muted">We couldn't find the category you're looking for.</p>
        <Link
          to="/"
          className="mt-6 inline-flex items-center gap-2 rounded-lg bg-fg px-4 py-2 text-sm font-semibold text-bg"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
      </div>
    )
  }

  // Define breadcrumbs for SEO and navigation
  const breadcrumbs = [
    { name: 'Home', url: `${window.location.origin}/` },
    ...(parentCat
      ? [{ name: parentCat.name, url: `${window.location.origin}/category/${parentCat.slug}` }]
      : []),
    ...(subSlug && currentCat
      ? [
          {
            name: currentCat.name,
            url: `${window.location.origin}/category/${parentCat?.slug}/${currentCat.slug}`,
          },
        ]
      : []),
  ]

  const categoryTitle = currentCat?.name ?? parentCat?.name ?? 'Categories'
  const categoryDescription = currentCat?.description ?? parentCat?.description ?? 'Browse deals by category'

  function handleResetFilters() {
    setSelectedSubs([])
    setSelectedBrands([])
    setSelectedStock([])
    setMinPrice('')
    setMaxPrice('')
    setMinRating(null)
  }

  return (
    <div key={`${parentSlug}-${subSlug}`} className="mx-auto max-w-6xl px-4 py-8">
      {parentCat && (
        <SeoTags
          title={categoryTitle}
          description={categoryDescription}
          breadcrumbs={breadcrumbs}
        />
      )}

      {/* Breadcrumb Navigation */}
      <nav className="mb-6 flex items-center gap-1.5 text-xs text-fg-subtle">
        <Link to="/" className="hover:text-fg transition-colors">
          Home
        </Link>
        <CaretRight weight="bold" className="h-3 w-3" />
        {subSlug && parentCat ? (
          <>
            <Link to={`/category/${parentCat.slug}`} className="hover:text-fg transition-colors">
              {parentCat.name}
            </Link>
            <CaretRight weight="bold" className="h-3 w-3" />
            <span className="text-fg-muted font-medium">{currentCat?.name}</span>
          </>
        ) : (
          <span className="text-fg-muted font-medium">{parentCat?.name}</span>
        )}
      </nav>

      {/* Category Header */}
      <div className="relative mb-8 overflow-hidden rounded-2xl border border-hairline bg-surface p-6 shadow-sm sm:p-8">
        <div className="absolute inset-0 bg-gradient-to-r from-accent/5 to-transparent pointer-events-none" />
        <div className="relative z-10 max-w-2xl">
          <Eyebrow>{subSlug ? 'Subcategory' : 'Category'}</Eyebrow>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">
            {categoryTitle}
          </h1>
          <p className="mt-3 text-base text-fg-muted leading-relaxed">
            {categoryDescription}
          </p>
        </div>
      </div>

      {/* Subcategory Quick Links (Horizontal pills if parent page) */}
      {!subSlug && parentCat && parentCat.children && parentCat.children.length > 0 && (
        <div className="mb-8">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-fg-subtle mb-3">
            Subcategories
          </h2>
          <div className="flex flex-wrap gap-2">
            {parentCat.children.map((sub) => (
              <Link key={sub.id} to={`/category/${parentCat.slug}/${sub.slug}`}>
                <CategoryPill label={sub.name} active={false} onClick={() => {}} />
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Main Layout Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Sidebar Filters (Desktop) */}
        <aside className="hidden lg:block space-y-6">
          <div className="rounded-xl border border-hairline bg-surface p-5 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-hairline pb-3">
              <span className="text-sm font-bold text-fg flex items-center gap-1.5">
                <Funnel className="h-4 w-4" />
                Filters
              </span>
              {(selectedSubs.length > 0 ||
                selectedBrands.length > 0 ||
                selectedStock.length > 0 ||
                minPrice !== '' ||
                maxPrice !== '' ||
                minRating !== null) && (
                <button
                  onClick={handleResetFilters}
                  className="text-xs font-semibold text-accent-deep dark:text-accent hover:underline"
                >
                  Clear all
                </button>
              )}
            </div>

            {/* Subcategories Selector (only if on parent page) */}
            {!subSlug && parentCat && parentCat.children && parentCat.children.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                  Subcategory
                </span>
                <div className="flex flex-col gap-2">
                  {parentCat.children.map((sub) => (
                    <label
                      key={sub.id}
                      className="flex items-center gap-2 text-sm text-fg-muted hover:text-fg cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedSubs.includes(sub.id)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedSubs((prev) => [...prev, sub.id])
                          } else {
                            setSelectedSubs((prev) => prev.filter((id) => id !== sub.id))
                          }
                        }}
                        className="rounded border-hairline text-accent focus:ring-accent"
                      />
                      <span>{sub.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Brands Selector */}
            {filterOptions.brands.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                  Brand
                </span>
                <div className="flex flex-col gap-2 max-h-[160px] overflow-y-auto scrollbar-thin">
                  {filterOptions.brands.map((brand) => (
                    <label
                      key={brand}
                      className="flex items-center gap-2 text-sm text-fg-muted hover:text-fg cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={selectedBrands.includes(brand)}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedBrands((prev) => [...prev, brand])
                          } else {
                            setSelectedBrands((prev) => prev.filter((b) => b !== brand))
                          }
                        }}
                        className="rounded border-hairline text-accent focus:ring-accent"
                      />
                      <span>{brand}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Price Filter */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                Price Range
              </span>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full rounded-lg border border-hairline bg-surface-2 px-3 py-1.5 text-sm focus:border-accent focus:outline-none"
                />
                <span className="text-fg-subtle">-</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value === '' ? '' : Number(e.target.value))}
                  className="w-full rounded-lg border border-hairline bg-surface-2 px-3 py-1.5 text-sm focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {/* Ratings Filter */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                Rating
              </span>
              <div className="flex flex-col gap-2">
                {[4, 3, 2].map((stars) => (
                  <button
                    key={stars}
                    onClick={() => setMinRating(minRating === stars ? null : stars)}
                    className={cn(
                      'flex items-center gap-2 text-sm text-left px-2 py-1 rounded-md transition-colors w-full',
                      minRating === stars
                        ? 'bg-accent/10 text-accent-deep dark:text-accent'
                        : 'text-fg-muted hover:bg-shell hover:text-fg',
                    )}
                  >
                    <div className="flex items-center gap-0.5">
                      {Array.from({ length: 5 }).map((_, i) => (
                        <Star
                          key={i}
                          weight={i < stars ? 'fill' : 'regular'}
                          className={cn('h-3.5 w-3.5', i < stars ? 'text-amber-400' : 'text-fg-subtle')}
                        />
                      ))}
                    </div>
                    <span>{stars}+ Stars</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Stock Status */}
            <div className="space-y-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                Availability
              </span>
              <div className="flex flex-col gap-2">
                <label className="flex items-center gap-2 text-sm text-fg-muted hover:text-fg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedStock.includes('in_stock')}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedStock((prev) => [...prev, 'in_stock'])
                      } else {
                        setSelectedStock((prev) => prev.filter((s) => s !== 'in_stock'))
                      }
                    }}
                    className="rounded border-hairline text-accent focus:ring-accent"
                  />
                  <span>In Stock</span>
                </label>
                <label className="flex items-center gap-2 text-sm text-fg-muted hover:text-fg cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedStock.includes('out_of_stock')}
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedStock((prev) => [...prev, 'out_of_stock'])
                      } else {
                        setSelectedStock((prev) => prev.filter((s) => s !== 'out_of_stock'))
                      }
                    }}
                    className="rounded border-hairline text-accent focus:ring-accent"
                  />
                  <span>Out of Stock</span>
                </label>
              </div>
            </div>
          </div>
        </aside>

        {/* Content Column */}
        <main className="col-span-1 lg:col-span-3 space-y-6">
          {/* Mobile Filter Trigger & Counter */}
          <div className="flex items-center justify-between border-b border-hairline pb-4 lg:border-none lg:pb-0">
            <div className="text-sm text-fg-subtle">
              Showing <span className="font-semibold text-fg">{filteredDeals.length}</span> deals
            </div>
            <button
              onClick={() => setShowMobileFilters(true)}
              className="flex items-center gap-1.5 rounded-lg border border-hairline bg-surface px-3 py-1.5 text-sm font-medium text-fg lg:hidden"
            >
              <Funnel className="h-4 w-4" />
              Filters
            </button>
          </div>

          {/* Active Filter Badges */}
          {(selectedSubs.length > 0 ||
            selectedBrands.length > 0 ||
            selectedStock.length > 0 ||
            minPrice !== '' ||
            maxPrice !== '' ||
            minRating !== null) && (
            <div className="flex flex-wrap gap-2 items-center">
              <span className="text-xs text-fg-subtle">Active filters:</span>
              {selectedSubs.map((subId) => {
                const subNode = parentCat?.children?.find((c) => c.id === subId)
                return (
                  <span
                    key={subId}
                    className="inline-flex items-center gap-1 rounded-full bg-shell px-2.5 py-1 text-xs text-fg"
                  >
                    {subNode?.name || 'Subcategory'}
                    <button
                      onClick={() => setSelectedSubs((prev) => prev.filter((id) => id !== subId))}
                      aria-label="Remove filter"
                    >
                      <X className="h-3 w-3 hover:text-danger" />
                    </button>
                  </span>
                )
              })}
              {selectedBrands.map((brand) => (
                <span
                  key={brand}
                  className="inline-flex items-center gap-1 rounded-full bg-shell px-2.5 py-1 text-xs text-fg"
                >
                  {brand}
                  <button
                    onClick={() => setSelectedBrands((prev) => prev.filter((b) => b !== brand))}
                    aria-label="Remove filter"
                  >
                    <X className="h-3 w-3 hover:text-danger" />
                  </button>
                </span>
              ))}
              {selectedStock.map((s) => (
                <span
                  key={s}
                  className="inline-flex items-center gap-1 rounded-full bg-shell px-2.5 py-1 text-xs text-fg"
                >
                  {s === 'in_stock' ? 'In Stock' : 'Out of Stock'}
                  <button
                    onClick={() => setSelectedStock((prev) => prev.filter((st) => st !== s))}
                    aria-label="Remove filter"
                  >
                    <X className="h-3 w-3 hover:text-danger" />
                  </button>
                </span>
              ))}
              {(minPrice !== '' || maxPrice !== '') && (
                <span className="inline-flex items-center gap-1 rounded-full bg-shell px-2.5 py-1 text-xs text-fg">
                  ${minPrice || '0'} - ${maxPrice || '∞'}
                  <button
                    onClick={() => {
                      setMinPrice('')
                      setMaxPrice('')
                    }}
                    aria-label="Remove filter"
                  >
                    <X className="h-3 w-3 hover:text-danger" />
                  </button>
                </span>
              )}
              {minRating !== null && (
                <span className="inline-flex items-center gap-1 rounded-full bg-shell px-2.5 py-1 text-xs text-fg">
                  {minRating}+ Stars
                  <button onClick={() => setMinRating(null)} aria-label="Remove filter">
                    <X className="h-3 w-3 hover:text-danger" />
                  </button>
                </span>
              )}
              <button
                onClick={handleResetFilters}
                className="text-xs font-semibold text-accent-deep dark:text-accent hover:underline ml-1"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Deals Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonCard key={i} />
              ))}
            </div>
          ) : filteredDeals.length > 0 ? (
            <>
              <motion.div
                variants={revealContainer}
                initial="hidden"
                whileInView="show"
                viewport={viewportOnce}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6"
              >
                {displayedDeals.map((deal) => (
                  <DealCard key={deal.id} deal={deal} />
                ))}
              </motion.div>

              {/* Load More Button */}
              {filteredDeals.length > visibleCount && (
                <div className="mt-8 flex justify-center">
                  <button
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="rounded-lg border border-hairline bg-surface px-6 py-2.5 text-sm font-semibold text-fg hover:bg-shell hover:border-fg-subtle transition-colors shadow-sm"
                  >
                    Load More Deals
                  </button>
                </div>
              )}
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-hairline bg-surface p-12 text-center">
              <h3 className="text-lg font-bold text-fg">No deals found</h3>
              <p className="mt-2 text-sm text-fg-muted">
                Try expanding your search criteria or resetting filters.
              </p>
              <button
                onClick={handleResetFilters}
                className="mt-6 rounded-lg bg-fg px-4 py-2 text-sm font-semibold text-bg hover:opacity-90 transition-opacity"
              >
                Reset Filters
              </button>
            </div>
          )}
        </main>
      </div>

      {/* Mobile Filters Slide-Over Drawer */}
      <AnimatePresence>
        {showMobileFilters && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.5 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowMobileFilters(false)}
              className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm"
            />
            {/* Content drawer */}
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="fixed inset-y-0 right-0 z-50 flex w-full max-w-sm flex-col bg-surface border-l border-hairline shadow-2xl p-6 overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-hairline pb-4 mb-6">
                <span className="text-lg font-bold text-fg flex items-center gap-1.5">
                  <Funnel className="h-5 w-5" />
                  Filters
                </span>
                <button
                  onClick={() => setShowMobileFilters(false)}
                  className="rounded-lg p-1.5 hover:bg-shell text-fg"
                  aria-label="Close filters"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-6 flex-1">
                {/* Subcategories Selector */}
                {!subSlug && parentCat && parentCat.children && parentCat.children.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                      Subcategory
                    </span>
                    <div className="flex flex-col gap-3">
                      {parentCat.children.map((sub) => (
                        <label
                          key={sub.id}
                          className="flex items-center gap-2.5 text-sm text-fg-muted cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedSubs.includes(sub.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedSubs((prev) => [...prev, sub.id])
                              } else {
                                setSelectedSubs((prev) => prev.filter((id) => id !== sub.id))
                              }
                            }}
                            className="rounded border-hairline text-accent focus:ring-accent h-4 w-4"
                          />
                          <span>{sub.name}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Brands Selector */}
                {filterOptions.brands.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                      Brand
                    </span>
                    <div className="flex flex-col gap-3 max-h-[160px] overflow-y-auto scrollbar-thin">
                      {filterOptions.brands.map((brand) => (
                        <label
                          key={brand}
                          className="flex items-center gap-2.5 text-sm text-fg-muted cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={selectedBrands.includes(brand)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedBrands((prev) => [...prev, brand])
                              } else {
                                setSelectedBrands((prev) => prev.filter((b) => b !== brand))
                              }
                            }}
                            className="rounded border-hairline text-accent focus:ring-accent h-4 w-4"
                          />
                          <span>{brand}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Price Filter */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                    Price Range
                  </span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      placeholder="Min"
                      value={minPrice}
                      onChange={(e) => setMinPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                    />
                    <span className="text-fg-subtle">-</span>
                    <input
                      type="number"
                      placeholder="Max"
                      value={maxPrice}
                      onChange={(e) => setMaxPrice(e.target.value === '' ? '' : Number(e.target.value))}
                      className="w-full rounded-lg border border-hairline bg-surface-2 px-3 py-2 text-sm focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>

                {/* Ratings Filter */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                    Rating
                  </span>
                  <div className="flex flex-col gap-2">
                    {[4, 3, 2].map((stars) => (
                      <button
                        key={stars}
                        onClick={() => setMinRating(minRating === stars ? null : stars)}
                        className={cn(
                          'flex items-center gap-2 text-sm text-left px-3 py-2 rounded-md transition-colors w-full border border-hairline bg-surface-2',
                          minRating === stars && 'bg-accent/15 border-accent text-accent-deep dark:text-accent',
                        )}
                      >
                        <div className="flex items-center gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              weight={i < stars ? 'fill' : 'regular'}
                              className={cn('h-4 w-4', i < stars ? 'text-amber-400' : 'text-fg-subtle')}
                            />
                          ))}
                        </div>
                        <span className="font-medium">{stars}+ Stars</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Stock Status */}
                <div className="space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                    Availability
                  </span>
                  <div className="flex flex-col gap-3">
                    <label className="flex items-center gap-2.5 text-sm text-fg-muted cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedStock.includes('in_stock')}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedStock((prev) => [...prev, 'in_stock'])
                          } else {
                            setSelectedStock((prev) => prev.filter((s) => s !== 'in_stock'))
                          }
                        }}
                        className="rounded border-hairline text-accent focus:ring-accent h-4 w-4"
                      />
                      <span>In Stock</span>
                    </label>
                    <label className="flex items-center gap-2.5 text-sm text-fg-muted cursor-pointer">
                      <input
                        type="checkbox"
                        checked={selectedStock.includes('out_of_stock')}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedStock((prev) => [...prev, 'out_of_stock'])
                          } else {
                            setSelectedStock((prev) => prev.filter((s) => s !== 'out_of_stock'))
                          }
                        }}
                        className="rounded border-hairline text-accent focus:ring-accent h-4 w-4"
                      />
                      <span>Out of Stock</span>
                    </label>
                  </div>
                </div>
              </div>

              <div className="border-t border-hairline pt-4 mt-6 flex gap-3">
                <button
                  onClick={handleResetFilters}
                  className="w-1/2 py-2 text-sm font-semibold rounded-lg border border-hairline text-fg hover:bg-shell transition-colors"
                >
                  Reset
                </button>
                <button
                  onClick={() => setShowMobileFilters(false)}
                  className="w-1/2 py-2 text-sm font-semibold rounded-lg bg-fg text-bg hover:opacity-90 transition-opacity"
                >
                  Apply ({filteredDeals.length})
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  )
}
