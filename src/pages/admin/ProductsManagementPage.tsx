import { useEffect, useState, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, PencilSimple, Trash, MagnifyingGlass, FileArrowUp, Star, Sparkle, CircleNotch } from '@phosphor-icons/react'
import { getCategories, getMerchants, createProduct, updateProduct, deleteProduct, createDeal, importRawDeal } from '@/lib/api'
import { supabase } from '@/lib/supabase'
import type { CategoryNode } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { Button, Card, Input, Modal, Select } from '@/components/ui'
import { cn } from '@/lib/utils'

interface ProductItem {
  id: string
  merchant_id: string
  title: string
  description: string | null
  image_url: string | null
  category: string | null
  category_id: string | null
  subcategory_id: string | null
  brand: string | null
  rating: number
  review_count: number
  stock_status: string
  created_at: string
}

interface ProductDraft {
  title: string
  merchantId: string
  brand: string
  description: string
  imageUrl: string
  category: string
  categoryId: string
  subcategoryId: string
  rating: number
  reviewCount: number
  stockStatus: string
  // Pricing & deal fields
  originalPrice: string
  salePrice: string
  dealScore: string
  affiliateUrl: string
}

const emptyDraft = (): ProductDraft => ({
  title: '',
  merchantId: '',
  brand: '',
  description: '',
  imageUrl: '',
  category: 'Tech',
  categoryId: '',
  subcategoryId: '',
  rating: 4.5,
  reviewCount: 15,
  stockStatus: 'in_stock',
  originalPrice: '',
  salePrice: '',
  dealScore: '80',
  affiliateUrl: '',
})

interface DbRowType {
  id: string
  merchant_id: string
  title: string
  description: string | null
  image_url: string | null
  category: string | null
  category_id: string | null
  subcategory_id: string | null
  brand: string | null
  rating: number | string
  review_count: number
  stock_status: string
  created_at: string
}

export function ProductsManagementPage() {
  const [products, setProducts] = useState<ProductItem[]>([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [catFilter, setCatFilter] = useState('all')

  const categoriesState = useAsync(() => getCategories(true), [])
  const categories = useMemo(() => categoriesState.data ?? [], [categoriesState.data])

  const merchantsState = useAsync(getMerchants, [])
  const merchants = merchantsState.data ?? []

  const [modalOpen, setModalOpen] = useState(false)
  const [isEdit, setIsEdit] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [draft, setDraft] = useState<ProductDraft>(emptyDraft())

  const [bulkModalOpen, setBulkModalOpen] = useState(false)
  const [csvText, setCsvText] = useState('')
  const [bulkError, setBulkError] = useState<string | null>(null)
  const [bulkSuccess, setBulkSuccess] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  // AI Autofill States
  const [rawText, setRawText] = useState('')
  const [autofilling, setAutofilling] = useState(false)
  const [autofillError, setAutofillError] = useState<string | null>(null)
  const [showAutofillTextarea, setShowAutofillTextarea] = useState(false)

  useEffect(() => {
    fetchProducts()
  }, [])

  async function fetchProducts() {
    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .order('created_at', { ascending: false })
      if (error) throw error

      const items: ProductItem[] = (data || []).map((p: DbRowType) => ({
        id: p.id,
        merchant_id: p.merchant_id,
        title: p.title,
        description: p.description,
        image_url: p.image_url,
        category: p.category,
        category_id: p.category_id,
        subcategory_id: p.subcategory_id,
        brand: p.brand,
        rating: Number(p.rating),
        review_count: p.review_count,
        stock_status: p.stock_status,
        created_at: p.created_at,
      }))

      setProducts(items)
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  // Flattened categories to resolve category names
  const categoryMap = useMemo(() => {
    const map = new Map<string, string>()
    const traverse = (nodes: CategoryNode[]) => {
      nodes.forEach((n) => {
        map.set(n.id, n.name)
        if (n.children) traverse(n.children)
      })
    }
    traverse(categories)
    return map
  }, [categories])

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        p.title.toLowerCase().includes(search.toLowerCase()) ||
        (p.brand && p.brand.toLowerCase().includes(search.toLowerCase()))
      const matchesCat =
        catFilter === 'all' ||
        p.category_id === catFilter ||
        p.subcategory_id === catFilter
      return matchesSearch && matchesCat
    })
  }, [products, search, catFilter])



  function handleOpenEdit(p: ProductItem) {
    setIsEdit(true)
    setSelectedId(p.id)
    setDraft({
      title: p.title,
      merchantId: p.merchant_id,
      brand: p.brand ?? '',
      description: p.description ?? '',
      imageUrl: p.image_url ?? '',
      category: p.category ?? 'Tech',
      categoryId: p.category_id ?? '',
      subcategoryId: p.subcategory_id ?? '',
      rating: p.rating,
      reviewCount: p.review_count,
      stockStatus: p.stock_status,
      originalPrice: '',
      salePrice: '',
      dealScore: '80',
      affiliateUrl: '',
    })
    setActionError(null)
    setModalOpen(true)
  }

  async function handleDelete(id: string) {
    if (!confirm('Are you sure you want to delete this product?')) return

    try {
      await deleteProduct(id)
      await fetchProducts()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      alert(`Error deleting product: ${msg}`)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setActionError(null)

    if (!draft.title.trim()) {
      setActionError('Title is required.')
      return
    }

    // Resolve text category based on the category_id selected
    const parentNode = categories.find((c) => c.id === draft.categoryId)
    const categoryText = parentNode ? parentNode.name : draft.category

    const payload = {
      title: draft.title.trim(),
      merchantId: draft.merchantId,
      brand: draft.brand.trim() || null,
      description: draft.description.trim() || null,
      imageUrl: draft.imageUrl.trim() || null,
      category: categoryText,
      category_id: draft.categoryId || null,
      subcategory_id: draft.subcategoryId || null,
      rating: Number(draft.rating),
      review_count: Number(draft.reviewCount),
      stock_status: draft.stockStatus,
    }

    try {
      if (isEdit && selectedId) {
        await updateProduct(selectedId, payload)
      } else {
        // Validate pricing: at least sale price is required so a deal can be created
        const originalPrice = Number(draft.originalPrice) || 0
        const salePrice = Number(draft.salePrice) || 0

        if (salePrice <= 0) {
          setActionError('Sale price is required to list the product as a deal.')
          return
        }
        if (originalPrice > 0 && salePrice >= originalPrice) {
          setActionError('Sale price must be less than original price.')
          return
        }

        // Create the deal (which also creates the product internally)
        const resolvedCategory = ['Tech', 'Fashion', 'Gaming', 'Home', 'Software', 'Travel'].includes(categoryText)
          ? categoryText as 'Tech' | 'Fashion' | 'Gaming' | 'Home' | 'Software' | 'Travel'
          : 'Tech' as const

        await createDeal({
          title: payload.title,
          category: resolvedCategory,
          category_id: payload.category_id,
          subcategory_id: payload.subcategory_id,
          rating: payload.rating,
          review_count: payload.review_count,
          stock_status: payload.stock_status,
          brand: payload.brand,
          merchantId: payload.merchantId,
          originalPrice: originalPrice > 0 ? originalPrice : salePrice * 1.2,
          salePrice,
          dealScore: Number(draft.dealScore) || 80,
          imageUrl: payload.imageUrl || undefined,
          affiliateUrl: draft.affiliateUrl.trim() || undefined,
        })
      }
      setModalOpen(false)
      await fetchProducts()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setActionError(msg)
    }
  }

  async function handleAIAutofill() {
    if (!rawText.trim() || autofilling) return
    setAutofilling(true)
    setAutofillError(null)
    try {
      const result = await importRawDeal(rawText, true)
      if (result.parsed) {
        const matchedMerchant = merchants.find(
          (m) => m.name.toLowerCase() === result.parsed!.merchantName.toLowerCase()
        )
        setDraft({
          title: result.parsed.title,
          brand: result.parsed.brand,
          merchantId: matchedMerchant?.id ?? merchants[0]?.id ?? '',
          description: result.parsed.description,
          imageUrl: result.parsed.imageUrl,
          category: result.parsed.category_name,
          categoryId: result.parsed.category_id,
          subcategoryId: result.parsed.subcategory_id,
          rating: result.parsed.rating,
          reviewCount: result.parsed.review_count,
          stockStatus: result.parsed.stock_status,
          originalPrice: result.parsed.originalPrice ? String(result.parsed.originalPrice) : '',
          salePrice: result.parsed.salePrice ? String(result.parsed.salePrice) : '',
          dealScore: '80',
          affiliateUrl: result.parsed.sourceUrl ?? '',
        })
        setShowAutofillTextarea(false)
        setRawText('')
      }
    } catch (err) {
      setAutofillError(err instanceof Error ? err.message : 'Failed to parse raw text.')
    } finally {
      setAutofilling(false)
    }
  }

  // Custom parser to split CSV with quotes safely
  function parseCSV(text: string) {
    const lines = text.split(/\r?\n/)
    if (lines.length < 2) return []

    // Extract headers
    const headers = lines[0].split(',').map((h) => h.trim().replace(/^["']|["']$/g, ''))
    const result = []

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim()
      if (!line) continue

      // Regex to match commas outside of quotes
      const matches = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || line.split(',')
      const row: Record<string, string> = {}

      headers.forEach((header, index) => {
        let val = matches[index] ? matches[index].trim() : ''
        // Remove enclosing quotes
        val = val.replace(/^["']|["']$/g, '')
        row[header] = val
      })
      result.push(row)
    }
    return result
  }

  async function handleBulkImport(e: React.FormEvent) {
    e.preventDefault()
    setBulkError(null)
    setBulkSuccess(null)

    if (!csvText.trim()) {
      setBulkError('Please paste some CSV data first.')
      return
    }

    try {
      const rows = parseCSV(csvText)
      if (rows.length === 0) {
        setBulkError('No valid data rows found in the CSV.')
        return
      }

      // Validate headers
      const required = ['title', 'merchant_id']
      const headers = Object.keys(rows[0])
      const missing = required.filter((r) => !headers.includes(r))
      if (missing.length > 0) {
        setBulkError(`Missing required columns in CSV: ${missing.join(', ')}. Found: ${headers.join(', ')}`)
        return
      }

      // Perform insertion
      let successCount = 0
      for (const row of rows) {
        // Resolve categories
        let catId: string | null = null
        let subId: string | null = null

        if (row.category_slug) {
          const findNodeBySlug = (nodes: CategoryNode[]): CategoryNode | undefined => {
            for (const n of nodes) {
              if (n.slug === row.category_slug) return n
              if (n.children) {
                const found = findNodeBySlug(n.children)
                if (found) return found
              }
            }
            return undefined
          }
          const node = findNodeBySlug(categories)
          if (node) {
            if (node.parentId) {
              subId = node.id
              catId = node.parentId
            } else {
              catId = node.id
            }
          }
        }

        await createProduct({
          title: row.title,
          merchantId: row.merchant_id,
          brand: row.brand || undefined,
          description: row.description || undefined,
          imageUrl: row.image_url || undefined,
          category: row.category || 'Tech',
          category_id: catId,
          subcategory_id: subId,
          rating: row.rating ? Number(row.rating) : undefined,
          review_count: row.review_count ? Number(row.review_count) : undefined,
          stock_status: row.stock_status || undefined,
        })
        successCount++
      }

      setBulkSuccess(`Successfully imported ${successCount} products!`)
      setCsvText('')
      await fetchProducts()
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err)
      setBulkError(`Bulk import stopped due to error: ${msg}`)
    }
  }

  const activeParentNode = categories.find((c) => c.id === draft.categoryId)

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-fg">Products Catalog</h1>
          <p className="text-sm text-fg-muted">
            Manage product catalog items, prices, brands, reviews, and categories.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="secondary" onClick={() => setBulkModalOpen(true)} className="flex items-center gap-1.5">
            <FileArrowUp weight="bold" className="h-4 w-4" />
            Bulk Import CSV
          </Button>
          <Button onClick={() => navigate('/admin/products/new')} className="flex items-center gap-1.5">
            <Plus weight="bold" className="h-4 w-4" />
            Add Product
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center justify-between">
        <div className="relative flex-1 max-w-sm">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-fg-subtle">
            <MagnifyingGlass weight="regular" className="h-4 w-4" />
          </span>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title or brand..."
            className="w-full rounded-lg border border-hairline bg-surface py-2 pl-9 pr-4 text-sm focus:border-accent focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-fg-subtle uppercase">Category:</label>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="rounded-lg border border-hairline bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <optgroup key={c.id} label={c.name}>
                <option value={c.id}>{c.name} (All)</option>
                {c.children?.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      {/* Datatable */}
      <Card className="overflow-hidden border-hairline bg-surface">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-hairline bg-surface-2 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                <th className="px-6 py-3.5 w-16">Preview</th>
                <th className="px-6 py-3.5">Product Title</th>
                <th className="px-6 py-3.5">Brand</th>
                <th className="px-6 py-3.5">Categories</th>
                <th className="px-6 py-3.5 w-24">Rating</th>
                <th className="px-6 py-3.5 w-32">Stock</th>
                <th className="px-6 py-3.5 w-24 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-fg-muted">
                    Loading products...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-fg-muted">
                    No products matching search or filters.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((p) => (
                  <tr key={p.id} className="hover:bg-shell/25 transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="h-10 w-10 overflow-hidden rounded-lg border border-hairline bg-surface-2 flex items-center justify-center">
                        {p.image_url ? (
                          <img src={p.image_url} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="text-[10px] text-fg-subtle">No Pic</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-fg line-clamp-1">{p.title}</div>
                      <div className="text-[10px] text-fg-subtle">ID: {p.id}</div>
                    </td>
                    <td className="px-6 py-3.5 text-sm text-fg-muted font-medium">
                      {p.brand || 'No Brand'}
                    </td>
                    <td className="px-6 py-3.5 text-sm text-fg-muted">
                      <div className="flex flex-col">
                        <span>{p.category_id ? categoryMap.get(p.category_id) : p.category}</span>
                        {p.subcategory_id && (
                          <span className="text-xs text-accent-deep dark:text-accent font-semibold">
                            ↳ {categoryMap.get(p.subcategory_id)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-1 text-sm text-fg font-medium">
                        <Star weight="fill" className="h-3.5 w-3.5 text-amber-400" />
                        <span>{p.rating}</span>
                        <span className="text-xs text-fg-subtle">({p.review_count})</span>
                      </div>
                    </td>
                    <td className="px-6 py-3.5">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                          p.stock_status === 'in_stock'
                            ? 'bg-accent/15 text-accent-deep dark:text-accent'
                            : 'bg-danger/15 text-danger',
                        )}
                      >
                        {p.stock_status === 'in_stock' ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(p)}
                          aria-label="Edit product"
                          className="rounded-lg p-1.5 text-fg-muted hover:bg-shell hover:text-fg"
                        >
                          <PencilSimple className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(p.id)}
                          aria-label="Delete product"
                          className="rounded-lg p-1.5 text-fg-muted hover:bg-shell hover:text-danger"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Edit / Add Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={isEdit ? 'Edit Catalog Product' : 'Add Catalog Product'}
        description="Configure product details to list on the search and category filters."
      >
        <form onSubmit={handleSubmit} className="space-y-4 max-w-lg w-full max-h-[72vh] overflow-y-auto pr-1">

          {actionError && (
            <div className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{actionError}</div>
          )}

          {/* AI Autofill Section */}
          {!isEdit && (
            <div className="rounded-xl border border-accent/20 bg-accent/5 p-3.5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-accent-deep dark:text-accent uppercase">
                  <Sparkle weight="fill" className="h-4 w-4" />
                  AI Autofill Form
                </span>
                <button
                  type="button"
                  onClick={() => setShowAutofillTextarea(!showAutofillTextarea)}
                  className="text-xs font-medium text-fg-muted hover:text-fg underline"
                >
                  {showAutofillTextarea ? 'Collapse' : 'Expand'}
                </button>
              </div>

              {showAutofillTextarea && (
                <div className="space-y-2.5">
                  {autofillError && (
                    <div className="rounded-lg bg-danger/10 p-2 text-xs text-danger">{autofillError}</div>
                  )}
                  <textarea
                    value={rawText}
                    onChange={(e) => setRawText(e.target.value)}
                    placeholder="Paste raw unstructured details (e.g. iPhone 15 Pro, Apple, Amazon, Price: $999...)"
                    rows={4}
                    disabled={autofilling}
                    className="w-full rounded-lg border border-hairline bg-surface p-2.5 text-xs text-fg focus:border-accent focus:outline-none disabled:opacity-50"
                  />
                  <Button
                    type="button"
                    onClick={handleAIAutofill}
                    disabled={autofilling || !rawText.trim()}
                    className="w-full text-xs py-1.5"
                  >
                    {autofilling ? (
                      <>
                        <CircleNotch className="h-3.5 w-3.5 animate-spin mr-1.5 text-accent" />
                        Analyzing Raw Data...
                      </>
                    ) : (
                      <>
                        <Sparkle weight="bold" className="h-3.5 w-3.5 mr-1.5 text-accent" />
                        Auto-populate Form
                      </>
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Title</label>
              <Input
                value={draft.title}
                onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                placeholder="e.g. iPhone 15 Pro Max - 256GB"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Brand</label>
                <Input
                  value={draft.brand}
                  onChange={(e) => setDraft((p) => ({ ...p, brand: e.target.value }))}
                  placeholder="e.g. Apple"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Merchant</label>
                <Select
                  options={merchants.map((m) => ({ label: m.name, value: m.id }))}
                  value={draft.merchantId}
                  onChange={(e) => setDraft((p) => ({ ...p, merchantId: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">
                  Category
                </label>
                <Select
                  options={[
                    { label: 'Select category...', value: '' },
                    ...categories.map((c) => ({ label: c.name, value: c.id }))
                  ]}
                  value={draft.categoryId}
                  onChange={(e) => {
                    const id = e.target.value
                    setDraft((p) => ({
                      ...p,
                      categoryId: id,
                      subcategoryId: '',
                    }))
                  }}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">
                  Subcategory
                </label>
                <Select
                  options={[
                    { label: 'None', value: '' },
                    ...(activeParentNode?.children?.map((sub) => ({
                      label: sub.name,
                      value: sub.id,
                    })) || []),
                  ]}
                  value={draft.subcategoryId}
                  disabled={!draft.categoryId}
                  onChange={(e) => setDraft((p) => ({ ...p, subcategoryId: e.target.value }))}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Image URL</label>
              <Input
                value={draft.imageUrl}
                onChange={(e) => setDraft((p) => ({ ...p, imageUrl: e.target.value }))}
                placeholder="https://picsum.photos/seed/phone/800/600"
              />
              {draft.imageUrl.trim() && (
                <div className="mt-2.5 flex justify-center border border-hairline rounded-lg overflow-hidden bg-bg-soft p-1 h-24 w-24">
                  <img
                    src={draft.imageUrl.trim()}
                    alt="Preview"
                    className="h-full w-full object-cover rounded-md"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none'
                    }}
                    onLoad={(e) => {
                      e.currentTarget.style.display = ''
                    }}
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Description</label>
              <textarea
                value={draft.description}
                onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                rows={3}
                placeholder="Catalog product features and overview"
                className="w-full rounded-lg border border-hairline bg-surface px-3 py-2 text-sm focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Rating</label>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  max="5"
                  value={draft.rating}
                  onChange={(e) => setDraft((p) => ({ ...p, rating: Number(e.target.value) }))}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Reviews</label>
                <Input
                  type="number"
                  min="0"
                  value={draft.reviewCount}
                  onChange={(e) => setDraft((p) => ({ ...p, reviewCount: Number(e.target.value) }))}
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Stock Status</label>
                <Select
                  options={[
                    { label: 'In Stock', value: 'in_stock' },
                    { label: 'Out of Stock', value: 'out_of_stock' },
                  ]}
                  value={draft.stockStatus}
                  onChange={(e) => setDraft((p) => ({ ...p, stockStatus: e.target.value }))}
                />
              </div>
            </div>
          </div>

          {/* Pricing & Deal Section — only shown when creating */}
          {!isEdit && (
            <div className="space-y-4 border-t border-hairline pt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-fg-subtle flex items-center gap-1.5">
                <Star weight="fill" className="h-3.5 w-3.5 text-amber-400" />
                Pricing &amp; Deal Info
              </h3>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Original Price</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={draft.originalPrice}
                    onChange={(e) => setDraft((p) => ({ ...p, originalPrice: e.target.value }))}
                    placeholder="29.99"
                  />
                  <span className="text-[10px] text-fg-muted">Leave blank to auto-calculate</span>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Sale Price *</label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={draft.salePrice}
                    onChange={(e) => setDraft((p) => ({ ...p, salePrice: e.target.value }))}
                    placeholder="19.99"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Deal Score</label>
                  <Input
                    type="number"
                    step="1"
                    min="0"
                    max="100"
                    value={draft.dealScore}
                    onChange={(e) => setDraft((p) => ({ ...p, dealScore: e.target.value }))}
                    placeholder="80"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">Affiliate / Product URL</label>
                <Input
                  value={draft.affiliateUrl}
                  onChange={(e) => setDraft((p) => ({ ...p, affiliateUrl: e.target.value }))}
                  placeholder="https://merchant.com/product?ref=alra"
                />
                <span className="text-[10px] text-fg-muted">Leave blank to use the merchant&apos;s default affiliate link.</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-hairline">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              {isEdit ? 'Save Changes' : 'Create Product & Deal'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Import Modal */}
      <Modal
        open={bulkModalOpen}
        onClose={() => setBulkModalOpen(false)}
        title="Bulk Import Products"
        description="Paste comma-separated rows. Required headers: title, merchant_id."
      >
        <form onSubmit={handleBulkImport} className="space-y-4 max-w-xl w-full">

          {bulkError && (
            <div className="rounded-lg bg-danger/10 p-3 text-sm text-danger">{bulkError}</div>
          )}
          {bulkSuccess && (
            <div className="rounded-lg bg-accent/10 p-3 text-sm text-accent-deep dark:text-accent">
              {bulkSuccess}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-fg-subtle uppercase mb-1.5">
                CSV Input
              </label>
              <textarea
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                rows={10}
                placeholder="title,merchant_id,brand,category_slug,rating,stock_status&#10;Galaxy S24 Ultra,a1111111-1111-1111-1111-111111111111,Samsung,smartphones,4.8,in_stock"
                className="w-full rounded-lg border border-hairline bg-surface p-3 text-xs font-mono focus:border-accent focus:outline-none leading-relaxed"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-hairline">
            <Button type="button" variant="secondary" onClick={() => setBulkModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">
              Import Rows
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
