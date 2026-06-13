import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Plus,
  Star,
  PencilSimple,
  Trash,
  MagnifyingGlass,
  CheckSquare,
  Square,
  Sparkle,
  CircleNotch,
  CheckCircle,
} from '@phosphor-icons/react'
import type { Deal } from '@/types'
import {
  getDeals,
  getMerchants,
  setDealFeatured as apiSetDealFeatured,
  deleteDeal as apiDeleteDeal,
  importRawDeal,
} from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { useRealtime } from '@/hooks/useRealtime'
import { Badge, Button, Card, Input, Modal, Select, Skeleton } from '@/components/ui'
import { DealScoreBar } from '@/components/DealScoreMeter'
import { cn, formatPrice, discountPercent as calcDiscount } from '@/lib/utils'

function isExpired(deal: Deal): boolean {
  return new Date(deal.expiresAt).getTime() < Date.now()
}

// Cap how many table rows mount at once; filtering/selection still run over the
// full set. Keeps the admin table responsive with large catalogs.
const ADMIN_PAGE_SIZE = 50



export function DealsManagementPage() {
  const navigate = useNavigate()
  const dealsState = useAsync(() => getDeals({ sort: 'newest' }), [])
  const merchantsState = useAsync(getMerchants, [])
  const merchants = merchantsState.data ?? []

  const [deals, setDeals] = useState<Deal[]>([])
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [visibleCount, setVisibleCount] = useState(ADMIN_PAGE_SIZE)
  const [actionError, setActionError] = useState<string | null>(null)

  // AI Raw paste states
  const [importModalOpen, setImportModalOpen] = useState(false)
  const [rawText, setRawText] = useState('')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [importedDeal, setImportedDeal] = useState<Deal | null>(null)

  const [prevDealsData, setPrevDealsData] = useState<Deal[] | null>(null)
  if (dealsState.data && dealsState.data !== prevDealsData) {
    setPrevDealsData(dealsState.data)
    setDeals(dealsState.data)
  }

  // Keep the table in sync as the pipeline upserts deals.
  useRealtime('deals', () => {
    void getDeals({ sort: 'newest' }).then(setDeals).catch(() => {})
  })

  const merchantName = (id: string) => merchants.find((m) => m.id === id)?.name ?? id

  const filtered = useMemo(() => {
    return deals.filter((d) => {
      const matchesSearch = d.title.toLowerCase().includes(search.toLowerCase())
      const expired = isExpired(d)
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && !expired) ||
        (statusFilter === 'expired' && expired)
      return matchesSearch && matchesStatus
    })
  }, [deals, search, statusFilter])

  const visible = filtered.slice(0, visibleCount)

  // Reset paging when the filtered set changes so a new filter starts at page 1.
  const [prevFilters, setPrevFilters] = useState({ search: '', statusFilter: 'all', dealsCount: 0 })
  if (
    search !== prevFilters.search ||
    statusFilter !== prevFilters.statusFilter ||
    deals.length !== prevFilters.dealsCount
  ) {
    setPrevFilters({ search, statusFilter, dealsCount: deals.length })
    setVisibleCount(ADMIN_PAGE_SIZE)
  }

  const allVisibleSelected =
    filtered.length > 0 && filtered.every((d) => selected.has(d.id))

  function toggleSelectAll() {
    setSelected((prev) => {
      if (allVisibleSelected) {
        const next = new Set(prev)
        filtered.forEach((d) => next.delete(d.id))
        return next
      }
      return new Set([...prev, ...filtered.map((d) => d.id)])
    })
  }

  function toggleRow(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function toggleFeature(id: string) {
    const deal = deals.find((d) => d.id === id)
    if (!deal) return
    const next = !deal.featured
    setActionError(null)
    setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, featured: next } : d)))
    void apiSetDealFeatured(id, next).catch((err: Error) => {
      setDeals((prev) => prev.map((d) => (d.id === id ? { ...d, featured: !next } : d)))
      setActionError(err.message)
    })
  }

  function deleteDeal(id: string) {
    const snapshot = deals
    setActionError(null)
    setDeals((prev) => prev.filter((d) => d.id !== id))
    setSelected((prev) => {
      const next = new Set(prev)
      next.delete(id)
      return next
    })
    void apiDeleteDeal(id).catch((err: Error) => {
      setDeals(snapshot)
      setActionError(err.message)
    })
  }

  function bulkDelete() {
    const ids = [...selected]
    const snapshot = deals
    setActionError(null)
    setDeals((prev) => prev.filter((d) => !selected.has(d.id)))
    setSelected(new Set())
    void Promise.all(ids.map((id) => apiDeleteDeal(id))).catch((err: Error) => {
      setDeals(snapshot)
      setActionError(err.message)
    })
  }

  function bulkFeature() {
    const ids = [...selected]
    setActionError(null)
    setDeals((prev) => prev.map((d) => (selected.has(d.id) ? { ...d, featured: true } : d)))
    setSelected(new Set())
    void Promise.all(ids.map((id) => apiSetDealFeatured(id, true))).catch((err: Error) => {
      setActionError(err.message)
    })
  }



  async function handleImport() {
    if (!rawText.trim() || importing) return
    setImporting(true)
    setImportError(null)
    setImportedDeal(null)
    try {
      const result = await importRawDeal(rawText)
      const newDeal = result.deal
      if (newDeal) {
        setImportedDeal(newDeal)
        setDeals((prev) => [newDeal, ...prev])
      } else {
        throw new Error('No deal returned from the server.')
      }
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Failed to parse and import deal.')
    } finally {
      setImporting(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row">
          <div className="sm:w-72">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search deals"
              leftIcon={<MagnifyingGlass weight="regular" className="h-4 w-4" />}
            />
          </div>
          <div className="sm:w-44">
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              options={[
                { label: 'All statuses', value: 'all' },
                { label: 'Active', value: 'active' },
                { label: 'Expired', value: 'expired' },
              ]}
            />
          </div>
        </div>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button
            variant="outline"
            onClick={() => {
              setImportModalOpen(true)
              setRawText('')
              setImportError(null)
              setImportedDeal(null)
            }}
          >
            <Sparkle weight="bold" className="h-4 w-4 text-accent" />
            AI Raw Import
          </Button>
          <Button onClick={() => navigate('/admin/products/new')}>
            <Plus weight="bold" className="h-4 w-4" />
            Add New Product
          </Button>
        </div>
      </div>

      {actionError && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {actionError}
        </p>
      )}

      {/* Bulk action bar */}
      {selected.size > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/30 bg-accent/10 px-4 py-3">
          <span className="nums text-sm font-medium text-accent-deep dark:text-accent">
            {selected.size} selected
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={bulkFeature}>
              <Star weight="regular" className="h-4 w-4" />
              Feature
            </Button>
            <Button size="sm" variant="danger" onClick={bulkDelete}>
              <Trash weight="regular" className="h-4 w-4" />
              Delete
            </Button>
          </div>
        </div>
      )}

      {/* Table */}
      <Card flat className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-hairline text-left">
                <th className="px-4 py-3">
                  <button type="button" onClick={toggleSelectAll} aria-label="Select all">
                    {allVisibleSelected ? (
                      <CheckSquare weight="fill" className="h-5 w-5 text-accent" />
                    ) : (
                      <Square weight="regular" className="h-5 w-5 text-fg-subtle" />
                    )}
                  </button>
                </th>
                {['Product', 'Merchant', 'Original', 'Sale', 'Discount', 'Score', 'Status', ''].map(
                  (h) => (
                    <th
                      key={h}
                      className="px-4 py-3 nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle"
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {dealsState.loading ? (
                Array.from({ length: 8 }).map((_, i) => (
                  <tr key={i} className="border-b border-hairline">
                    <td colSpan={9} className="px-4 py-3">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-12 text-center text-fg-muted">
                    No deals match the current filters.
                  </td>
                </tr>
              ) : (
                <>
                {visible.map((deal) => {
                  const expired = isExpired(deal)
                  const isSel = selected.has(deal.id)
                  return (
                    <tr
                      key={deal.id}
                      className={cn(
                        'border-b border-hairline transition-colors hover:bg-shell',
                        isSel && 'bg-accent/5',
                      )}
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => toggleRow(deal.id)}
                          aria-label="Select row"
                        >
                          {isSel ? (
                            <CheckSquare weight="fill" className="h-5 w-5 text-accent" />
                          ) : (
                            <Square weight="regular" className="h-5 w-5 text-fg-subtle" />
                          )}
                        </button>
                      </td>
                      <td className="max-w-[260px] px-4 py-3">
                        <div className="flex items-center gap-3">
                          <img
                            src={deal.productImage}
                            alt=""
                            className="h-9 w-9 shrink-0 rounded-lg object-cover"
                          />
                          <span className="flex items-center gap-1.5 truncate text-fg">
                            {deal.featured && (
                              <Star weight="fill" className="h-3.5 w-3.5 shrink-0 text-accent" />
                            )}
                            <span className="truncate">{deal.title}</span>
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-fg-muted">{merchantName(deal.merchantId)}</td>
                      <td className="px-4 py-3 nums text-fg-subtle line-through">
                        {formatPrice(deal.originalPrice)}
                      </td>
                      <td className="px-4 py-3 nums font-medium text-fg">
                        {formatPrice(deal.salePrice)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone="accent" mono>
                          -{calcDiscount(deal.originalPrice, deal.salePrice)}%
                        </Badge>
                      </td>
                      <td className="w-28 px-4 py-3">
                        <DealScoreBar score={deal.dealScore} />
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={expired ? 'neutral' : 'accent'}>
                          {expired ? 'Expired' : 'Active'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <IconAction
                            label="Feature"
                            active={deal.featured}
                            onClick={() => toggleFeature(deal.id)}
                          >
                            <Star
                              weight={deal.featured ? 'fill' : 'regular'}
                              className="h-4 w-4"
                            />
                          </IconAction>
                          <IconAction
                            label="Edit"
                            onClick={() =>
                              alert('Deal editing is managed via the Products page.')
                            }
                          >
                            <PencilSimple weight="regular" className="h-4 w-4" />
                          </IconAction>
                          <IconAction label="Delete" onClick={() => deleteDeal(deal.id)}>
                            <Trash weight="regular" className="h-4 w-4" />
                          </IconAction>
                        </div>
                      </td>
                    </tr>
                  )
                })}
                {filtered.length > visibleCount && (
                  <tr>
                    <td colSpan={9} className="px-4 py-4 text-center">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((c) => c + ADMIN_PAGE_SIZE)}
                        className="inline-flex items-center gap-2 rounded-xl border border-hairline bg-surface px-5 py-2 text-sm font-medium text-fg transition-colors hover:bg-shell"
                      >
                        Load more
                        <span className="nums text-fg-subtle">
                          ({visibleCount} / {filtered.length})
                        </span>
                      </button>
                    </td>
                  </tr>
                )}
                </>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* AI Raw Import Modal */}
      <Modal
        open={importModalOpen}
        onClose={() => {
          if (!importing) setImportModalOpen(false)
        }}
        title="AI Raw Product Importer"
        description="Paste raw unstructured affiliate text. The AI will parse attributes, match category, generate tags, and create records automatically."
        footer={
          importedDeal ? (
            <Button onClick={() => setImportModalOpen(false)}>Close</Button>
          ) : (
            <>
              <Button variant="ghost" onClick={() => setImportModalOpen(false)} disabled={importing}>
                Cancel
              </Button>
              <Button onClick={handleImport} disabled={importing || !rawText.trim()}>
                {importing ? (
                  <>
                    <CircleNotch weight="bold" className="h-4 w-4 animate-spin text-accent" />
                    Parsing...
                  </>
                ) : (
                  <>
                    <Sparkle weight="fill" className="h-4 w-4 text-accent" />
                    Parse & Import
                  </>
                )}
              </Button>
            </>
          )
        }
      >
        <div className="flex flex-col gap-4">
          {importError && (
            <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
              {importError}
            </p>
          )}

          {!importedDeal ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="raw-text-area" className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
                Raw Affiliate Product Info
              </label>
              <textarea
                id="raw-text-area"
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder="Paste product info here (Title, Price, Affiliate Link, Notes...)"
                rows={8}
                disabled={importing}
                className="w-full rounded-xl border border-hairline bg-bg-soft p-3.5 text-sm text-fg placeholder:text-fg-subtle focus:border-accent/40 focus:outline-none disabled:opacity-50"
              />
              <span className="text-xs text-fg-muted">
                Tip: Direct paste from Telegram channels, WhatsApp groups, or merchant listings.
              </span>
            </div>
          ) : (
            <div className="flex flex-col gap-4 rounded-xl border border-accent/20 bg-accent/5 p-4">
              <div className="flex items-center gap-1.5 text-accent-deep dark:text-accent font-serif text-base font-semibold">
                <CheckCircle weight="fill" className="h-5 w-5" />
                Import Successful!
              </div>
              <div className="flex gap-3">
                <img
                  src={importedDeal.productImage}
                  alt=""
                  className="h-16 w-16 rounded-lg object-cover border border-hairline"
                />
                <div className="flex-1 min-w-0">
                  <h4 className="font-serif text-base text-fg truncate">{importedDeal.title}</h4>
                  <p className="text-xs text-fg-muted mt-0.5">
                    Merchant: <span className="text-fg">{merchantName(importedDeal.merchantId)}</span>
                  </p>
                  <p className="text-xs text-fg-muted">
                    Category: <span className="text-fg">{importedDeal.category}</span>
                  </p>
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-sm font-semibold text-fg">{formatPrice(importedDeal.salePrice)}</span>
                    <span className="text-xs text-fg-subtle line-through">{formatPrice(importedDeal.originalPrice)}</span>
                    <span className="text-xs text-accent">({calcDiscount(importedDeal.originalPrice, importedDeal.salePrice)}% off)</span>
                  </div>
                </div>
              </div>
              <div className="border-t border-hairline pt-3 mt-1 flex flex-col gap-1.5 text-xs">
                <p className="text-fg-muted">
                  <strong>AI Explanation:</strong> {importedDeal.aiExplanation}
                </p>
                {importedDeal.description.includes('Tags:') && (
                  <p className="text-fg-muted">
                    <strong>Generated Tags:</strong>{' '}
                    <span className="font-mono text-accent">
                      {importedDeal.description.split('Tags:')[1]}
                    </span>
                  </p>
                )}
              </div>
              <a
                href={`/deal/${importedDeal.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 text-center inline-block w-full rounded-xl border border-hairline bg-surface py-2 text-xs font-semibold text-fg transition-colors hover:bg-shell"
              >
                View Deal on Website
              </a>
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}



function IconAction({
  children,
  label,
  active,
  onClick,
}: {
  children: React.ReactNode
  label: string
  active?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={cn(
        'flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-fg-subtle transition-colors hover:border-hairline hover:bg-shell hover:text-fg',
        active && 'text-accent',
      )}
    >
      {children}
    </button>
  )
}
