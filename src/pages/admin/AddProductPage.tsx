import { useState, useMemo, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  Sparkle,
  CircleNotch,
  CheckCircle,
  Package,
  Tag,
  Star,
  TrendDown,
  ImageSquare,
  Robot,
  FileArrowUp,
  X,
  Check,
} from '@phosphor-icons/react'
import { getCategories, getMerchants, createDeal, importRawDeal, createImportLog, CATEGORIES } from '@/lib/api'
import type { Category } from '@/types'
import { useAsync } from '@/hooks/useAsync'
import { Button, Card, Input, Select } from '@/components/ui'
import { formatPrice, discountPercent, savingsAmount, cn } from '@/lib/utils'
import { runUniversalImport } from '@/services/productImporter'
import { detectPlatform } from '@/services/productImporter/urlDetector'

// ---------------------------------------------------------------------------
// Draft type — combines product catalog fields with deal / pricing fields
// ---------------------------------------------------------------------------

interface ProductDealDraft {
  // Product fields
  title: string
  brand: string
  merchantId: string
  description: string
  imageUrl: string
  categoryId: string
  subcategoryId: string
  rating: number
  reviewCount: number
  stockStatus: string
  // Deal fields
  originalPrice: string
  salePrice: string
  dealScore: string
  affiliateUrl: string
  // Extended fields
  images: string[]
  features: string[]
}

const emptyDraft = (): ProductDealDraft => ({
  title: '',
  brand: '',
  merchantId: '',
  description: '',
  imageUrl: '',
  categoryId: '',
  subcategoryId: '',
  rating: 4.5,
  reviewCount: 15,
  stockStatus: 'in_stock',
  originalPrice: '',
  salePrice: '',
  dealScore: '80',
  affiliateUrl: '',
  images: [],
  features: [],
})

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

export function AddProductPage() {
  const navigate = useNavigate()

  // Data loaders
  const categoriesState = useAsync(() => getCategories(true), [])
  const categories = useMemo(() => categoriesState.data ?? [], [categoriesState.data])
  const merchantsState = useAsync(getMerchants, [])
  const merchants = merchantsState.data ?? []

  // Form state
  const [draft, setDraft] = useState<ProductDealDraft>(emptyDraft())
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  // Import states
  const [importMethod, setImportMethod] = useState<'text' | 'url'>('url')
  const [rawInput, setRawInput] = useState('')
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState<string | null>(null)
  const [importSuccess, setImportSuccess] = useState(false)
  
  // Progress tracker steps
  const [steps, setSteps] = useState({
    detection: 'pending' as 'pending' | 'loading' | 'success' | 'error',
    extraction: 'pending' as 'pending' | 'loading' | 'success' | 'error',
    compliance: 'pending' as 'pending' | 'loading' | 'success' | 'error',
    enhancement: 'pending' as 'pending' | 'loading' | 'success' | 'error',
  })

  // Auto-select first merchant once loaded
  const merchantInitRef = useRef(false)
  useEffect(() => {
    if (!merchantInitRef.current && merchants.length > 0 && !draft.merchantId) {
      setDraft((p) => ({ ...p, merchantId: merchants[0].id }))
      merchantInitRef.current = true
    }
  }, [merchants, draft.merchantId])

  // Computed pricing (for live preview)
  const origPrice = Number(draft.originalPrice) || 0
  const salePriceNum = Number(draft.salePrice) || 0
  const discount = discountPercent(origPrice, salePriceNum)
  const savings = savingsAmount(origPrice, salePriceNum)
  const hasPricing = salePriceNum > 0

  // Active parent category for subcategory dropdown
  const activeParent = categories.find((c) => c.id === draft.categoryId)

  // ------ Client-side fallback parser ----------------------------------------
  function clientSideParse(text: string): Partial<ProductDealDraft> | null {
    const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
    if (lines.length === 0) return null

    const partial: Partial<ProductDealDraft> = {}

    // --- Extract URL ---
    const urlMatch = text.match(/https?:\/\/[^\s\]]+/i)
    if (urlMatch) partial.affiliateUrl = urlMatch[0]

    // --- Extract merchant from URL domain ---
    if (partial.affiliateUrl) {
      try {
        const hostname = new URL(partial.affiliateUrl).hostname.toLowerCase()
        const domainMap: Record<string, string> = {
          'temu.to': 'Temu', 'temu.com': 'Temu',
          'amazon.com': 'Amazon', 'amzn.to': 'Amazon', 'amazon.ca': 'Amazon',
          'walmart.com': 'Walmart', 'walmart.ca': 'Walmart',
          'aliexpress.com': 'AliExpress',
          'ebay.com': 'eBay', 'ebay.ca': 'eBay',
          'bestbuy.com': 'Best Buy',
        }
        for (const [domain, name] of Object.entries(domainMap)) {
          if (hostname === domain || hostname.endsWith(`.${domain}`)) {
            const match = merchants.find(
              (m) => m.name.toLowerCase() === name.toLowerCase(),
            )
            if (match) partial.merchantId = match.id
            break
          }
        }
      } catch { /* invalid URL */ }
    }

    // --- Extract prices ---
    const priceRegex = /(?:CA|AU|US|HK|NZ|SG)?\$[\d,.]+|€[\d,.]+|£[\d,.]+|¥[\d,.]+|₹[\d,.]+|R\$[\d,.]+/gi
    const allPrices: number[] = []
    let priceMatch: RegExpExecArray | null
    while ((priceMatch = priceRegex.exec(text)) !== null) {
      const numStr = priceMatch[0].replace(/[^0-9.]/g, '')
      const num = parseFloat(numStr)
      if (!isNaN(num) && num > 0) allPrices.push(num)
    }

    if (allPrices.length >= 2) {
      const sorted = [...allPrices].sort((a, b) => b - a)
      partial.originalPrice = String(sorted[0])
      partial.salePrice = String(sorted[1])
    } else if (allPrices.length === 1) {
      partial.salePrice = String(allPrices[0])
    }

    // --- Extract title ---
    for (const line of lines) {
      const cleaned = line
        .replace(/^[🎉👉⚠️🔥💰✅❌🛒🆕⭐]+\s*/g, '')
        .replace(/\[.*?\]/g, '')
        .replace(/https?:\/\/\S+/gi, '')
        .replace(/exclusive\s+deal/gi, '')
        .replace(/item\s+link\s*:/gi, '')
        .replace(/every\s+new\s+app\s+user.*/gi, '')
        .trim()
      if (cleaned.length > 15) {
        partial.title = cleaned
        break
      }
    }

    return (partial.title || partial.salePrice) ? partial : null
  }

  // ------ Importer Action --------------------------------------------------

  async function handleImport() {
    if (!rawInput.trim() || importing) return
    
    setImporting(true)
    setImportError(null)
    setImportSuccess(false)
    setSteps({
      detection: 'pending',
      extraction: 'pending',
      compliance: 'pending',
      enhancement: 'pending',
    })

    const inputVal = rawInput.trim()

    // Determine flow based on selection OR auto-detect URL vs Text
    const isUrlInput = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})/i.test(inputVal)
    const activeMethod = isUrlInput ? 'url' : 'text'
    setImportMethod(activeMethod)

    if (activeMethod === 'text') {
      // --- Legacy Raw Text smart fill flow ---
      setSteps(prev => ({ ...prev, detection: 'loading' }))
      const localParsed = clientSideParse(inputVal)
      setSteps(prev => ({ ...prev, detection: 'success', extraction: 'loading' }))

      try {
        const result = await importRawDeal(inputVal, true) // dryRun = true
        setSteps(prev => ({ ...prev, extraction: 'success', compliance: 'success', enhancement: 'loading' }))
        
        if (result.parsed) {
          const matchedMerchant = merchants.find(
            (m) => m.name.toLowerCase() === result.parsed!.merchantName.toLowerCase(),
          )

          const aiOriginal = result.parsed.originalPrice != null ? result.parsed.originalPrice : 0
          const aiSale = result.parsed.salePrice != null ? result.parsed.salePrice : 0
          const aiUrl = result.parsed.sourceUrl || ''

          const finalSale = aiSale > 0 ? aiSale : (localParsed?.salePrice ? Number(localParsed.salePrice) : 0)
          const finalOriginal = aiOriginal > 0 && aiOriginal !== aiSale
            ? aiOriginal
            : (localParsed?.originalPrice ? Number(localParsed.originalPrice) : 0)

          let computedScore = 80
          if (finalOriginal > 0 && finalSale > 0 && finalOriginal > finalSale) {
            const discPct = ((finalOriginal - finalSale) / finalOriginal) * 100
            computedScore = Math.min(100, Math.round(50 + discPct * 0.5))
          }

          setDraft({
            title: result.parsed.title || localParsed?.title || '',
            brand: result.parsed.brand || '',
            merchantId: matchedMerchant?.id ?? localParsed?.merchantId ?? merchants[0]?.id ?? '',
            description: result.parsed.description || '',
            imageUrl: result.parsed.imageUrl || '',
            categoryId: result.parsed.category_id || '',
            subcategoryId: result.parsed.subcategory_id || '',
            rating: result.parsed.rating ?? 4.5,
            reviewCount: result.parsed.review_count ?? 10,
            stockStatus: result.parsed.stock_status || 'in_stock',
            originalPrice: finalOriginal > 0 ? String(finalOriginal) : '',
            salePrice: finalSale > 0 ? String(finalSale) : '',
            dealScore: String(computedScore),
            affiliateUrl: aiUrl || localParsed?.affiliateUrl || '',
            images: result.parsed.imageUrl ? [result.parsed.imageUrl] : [],
            features: [],
          })
          setSteps(prev => ({ ...prev, enhancement: 'success' }))
          setImportSuccess(true)
          setRawInput('')

          void createImportLog({
            source_url: 'Manually pasted raw text',
            platform: 'raw_text',
            extraction_method: 'legacy_api',
            ai_used: true,
            status: 'success',
          })
        }
      } catch (err) {
        // Fallback parsing when server is offline
        if (localParsed) {
          setDraft((prev) => ({
            ...prev,
            title: localParsed.title || '',
            originalPrice: localParsed.originalPrice || '',
            salePrice: localParsed.salePrice || '',
            affiliateUrl: localParsed.affiliateUrl || '',
            merchantId: localParsed.merchantId || prev.merchantId,
          }))
          setSteps(prev => ({ ...prev, extraction: 'success', compliance: 'success', enhancement: 'error' }))
          setImportSuccess(true)
          setImportError('AI enrichment unavailable. Product information extracted using fallback mode.')
          setRawInput('')

          void createImportLog({
            source_url: 'Manually pasted raw text',
            platform: 'raw_text',
            extraction_method: 'fallback_client',
            ai_used: false,
            status: 'success',
            error_message: err instanceof Error ? err.message : String(err),
          })
        } else {
          setSteps(prev => ({ ...prev, extraction: 'error' }))
          setImportError(err instanceof Error ? err.message : 'Failed to analyze text.')
          
          void createImportLog({
            source_url: 'Manually pasted raw text',
            platform: 'raw_text',
            extraction_method: 'legacy_api',
            ai_used: true,
            status: 'failed',
            error_message: err instanceof Error ? err.message : String(err),
          })
        }
      } finally {
        setImporting(false)
      }
    } else {
      // --- Universal Product URL extraction engine ---
      try {
        const result = await runUniversalImport(inputVal, (update) => {
          setSteps((prev) => ({
            ...prev,
            [update.step]: update.status,
          }))
        })

        if (result.success && result.product) {
          const product = result.product
          const enhanced = result.enhanced

          // Match extracted merchant to configured DB merchants
          const matchedMerchant = merchants.find(
            (m) => m.name.toLowerCase() === (product.merchant || '').toLowerCase()
          )

          // Try to match parent category by name
          let matchedCatId = ''
          if (enhanced?.category) {
            const catNode = categories.find(
              (c) => c.name.toLowerCase() === enhanced.category.toLowerCase()
            )
            if (catNode) matchedCatId = catNode.id
          }

          // Compute deal score
          const orig = Number(product.originalPrice) || 0
          const sale = Number(product.price) || 0
          let score = Number(enhanced?.dealScore || 80)
          if (score === 80 && orig > 0 && sale > 0 && orig > sale) {
            const discPct = ((orig - sale) / orig) * 100
            score = Math.min(100, Math.round(50 + discPct * 0.5))
          }

          setDraft({
            title: enhanced?.seoTitle || product.title || '',
            brand: product.brand || '',
            merchantId: matchedMerchant?.id || merchants[0]?.id || '',
            description: enhanced?.description || product.description || '',
            imageUrl: product.images[0] || '',
            categoryId: matchedCatId,
            subcategoryId: '', // Admin selects subcategory manually if needed
            rating: Number(product.rating) || 4.5,
            reviewCount: Number(product.reviewCount) || 10,
            stockStatus: product.availability === 'out_of_stock' ? 'out_of_stock' : 'in_stock',
            originalPrice: product.originalPrice || '',
            salePrice: product.price || '',
            dealScore: String(score),
            affiliateUrl: product.affiliateUrl || product.productUrl || '',
            images: product.images,
            features: enhanced?.features || product.features || [],
          })

          setImportSuccess(true)
          setRawInput('')

          if (result.error) {
            // Enhanced agent was offline, but extraction succeeded
            setImportError('AI enrichment unavailable. Product information extracted using fallback mode.')
          }

          void createImportLog({
            source_url: inputVal,
            platform: result.platform,
            extraction_method: 'url_extraction',
            ai_used: !result.error,
            status: 'success',
          })
        } else {
          throw new Error(result.error || 'Failed to extract product details from URL.')
        }
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Import failed.')
        
        const platformResult = detectPlatform(inputVal)
        void createImportLog({
          source_url: inputVal,
          platform: platformResult.platform,
          extraction_method: 'url_extraction',
          ai_used: true,
          status: 'failed',
          error_message: err instanceof Error ? err.message : String(err),
        })
      } finally {
        setImporting(false)
      }
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setFormError(null)

    // ----- Validation -----
    if (!draft.title.trim()) {
      setFormError('Product title is required.')
      return
    }
    if (!draft.merchantId) {
      setFormError('Please select a merchant.')
      return
    }

    const salePrice = Number(draft.salePrice) || 0
    const originalPrice = Number(draft.originalPrice) || 0

    if (salePrice <= 0) {
      setFormError('Sale price is required to create a deal listing.')
      return
    }
    if (originalPrice > 0 && salePrice >= originalPrice) {
      setFormError('Sale price must be less than the original price.')
      return
    }

    // Resolve text-based category from the selected category_id
    const parentNode = categories.find((c) => c.id === draft.categoryId)
    const categoryText = parentNode ? parentNode.name : 'Tech'
    const resolvedCategory = CATEGORIES.includes(categoryText as Category)
      ? (categoryText as Category)
      : ('Tech' as Category)

    setSubmitting(true)
    try {
      await createDeal({
        title: draft.title.trim(),
        category: resolvedCategory,
        category_id: draft.categoryId || null,
        subcategory_id: draft.subcategoryId || null,
        rating: draft.rating,
        review_count: draft.reviewCount,
        stock_status: draft.stockStatus,
        brand: draft.brand.trim() || null,
        merchantId: draft.merchantId,
        originalPrice: originalPrice > 0 ? originalPrice : salePrice * 1.2,
        salePrice,
        dealScore: Number(draft.dealScore) || 80,
        imageUrl: draft.imageUrl.trim() || undefined,
        affiliateUrl: draft.affiliateUrl.trim() || undefined,
        description: draft.description,
        images: draft.images.length > 0 ? draft.images : undefined,
      })
      setSuccess(true)
      setTimeout(() => navigate('/admin/products'), 1400)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to create product and deal.')
    } finally {
      setSubmitting(false)
    }
  }

  const set = <K extends keyof ProductDealDraft>(key: K, value: ProductDealDraft[K]) =>
    setDraft((p) => ({ ...p, [key]: value }))

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      {/* ---- Header ---- */}
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-hairline bg-shell text-fg-muted transition-colors hover:text-fg"
          aria-label="Go back"
        >
          <ArrowLeft weight="regular" className="h-4 w-4" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-fg">Universal Product Import System</h1>
          <p className="text-sm text-fg-muted">
            Import products and deals seamlessly using raw deal texts or URLs from Amazon, Temu, AliExpress, and more.
          </p>
        </div>
      </div>

      {/* ---- Success Banner ---- */}
      {success && (
        <div className="flex items-center gap-3 rounded-xl border border-accent/30 bg-accent/10 px-5 py-4 text-accent-deep dark:text-accent animate-reveal">
          <CheckCircle weight="fill" className="h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Product &amp; deal created successfully!</p>
            <p className="text-sm opacity-80">Saving multiple images and redirecting to the products catalog…</p>
          </div>
        </div>
      )}

      {/* ---- Top-level Form Error ---- */}
      {formError && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 px-5 py-4 text-sm text-danger animate-reveal">
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[360px_1fr_340px]">
          
          {/* ==================== LEFT COLUMN: Import Center ==================== */}
          <div className="space-y-6">
            <Card className="overflow-hidden border-accent/20">
              <div className="border-b border-accent/15 bg-accent/5 px-5 py-4">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent-deep dark:text-accent">
                    <Robot weight="fill" className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="flex items-center gap-1.5 text-sm font-bold text-fg">
                      Import Center
                      <Sparkle weight="fill" className="h-3.5 w-3.5 text-accent animate-pulse" />
                    </h2>
                  </div>
                </div>
              </div>

              <div className="space-y-4 p-5">
                {/* Method selector */}
                <div className="flex flex-col gap-2">
                  <span className="nums text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">
                    Import Method
                  </span>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 text-sm text-fg-muted hover:text-fg cursor-pointer">
                      <input
                        type="radio"
                        name="import-method"
                        checked={importMethod === 'url'}
                        onChange={() => setImportMethod('url')}
                        className="text-accent focus:ring-accent"
                      />
                      <span>Product URL</span>
                    </label>
                    <label className="flex items-center gap-2 text-sm text-fg-muted hover:text-fg cursor-pointer">
                      <input
                        type="radio"
                        name="import-method"
                        checked={importMethod === 'text'}
                        onChange={() => setImportMethod('text')}
                        className="text-accent focus:ring-accent"
                      />
                      <span>Paste Deal Text</span>
                    </label>
                  </div>
                </div>

                {/* Status Banners */}
                {importError && (
                  <div className={cn(
                    'rounded-lg border px-3 py-2 text-xs',
                    importSuccess
                      ? 'border-amber-400/30 bg-amber-400/10 text-amber-700 dark:text-amber-300'
                      : 'border-danger/30 bg-danger/10 text-danger',
                  )}>
                    {importError}
                  </div>
                )}
                {importSuccess && !importError && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-3 py-2 text-xs font-medium text-accent-deep dark:text-accent">
                    <CheckCircle weight="fill" className="h-3.5 w-3.5" />
                    Form populated successfully!
                  </div>
                )}

                {/* Main Input Textarea */}
                <div className="flex flex-col gap-1.5">
                  <label className="nums text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">
                    {importMethod === 'url' ? 'Product Link / URL' : 'Raw Deal description'}
                  </label>
                  <textarea
                    value={rawInput}
                    onChange={(e) => setRawInput(e.target.value)}
                    placeholder={
                      importMethod === 'url'
                        ? 'Paste Amazon, Temu, AliExpress, Walmart, or eBay product link here...'
                        : "Paste raw telegram / newsletter deal description here..."
                    }
                    rows={5}
                    disabled={importing || success}
                    className="w-full rounded-xl border border-hairline bg-bg-soft p-3.5 text-xs text-fg placeholder:text-fg-subtle focus:border-accent/40 focus:outline-none disabled:opacity-50"
                  />
                </div>

                <Button
                  type="button"
                  onClick={handleImport}
                  disabled={importing || !rawInput.trim() || success}
                  className="w-full"
                >
                  {importing ? (
                    <>
                      <CircleNotch weight="bold" className="h-4 w-4 animate-spin text-accent" />
                      Analyzing Product...
                    </>
                  ) : (
                    <>
                      <FileArrowUp weight="bold" className="h-4 w-4" />
                      Extract &amp; Import
                    </>
                  )}
                </Button>

                {/* Progress trackers */}
                {importing && (
                  <div className="mt-4 border-t border-hairline pt-4 space-y-2.5">
                    <ProgressStep label="Website detected" status={steps.detection} />
                    <ProgressStep label="Product information extracted" status={steps.extraction} />
                    <ProgressStep label="Images found" status={steps.extraction} />
                    <ProgressStep label="AI optimization completed" status={steps.enhancement} />
                  </div>
                )}
              </div>
            </Card>
          </div>

          {/* ==================== MIDDLE COLUMN: Product Information ==================== */}
          <div className="space-y-6">
            <Card>
              <div className="border-b border-hairline px-5 py-4">
                <h2 className="flex items-center gap-2 text-sm font-bold text-fg">
                  <Package weight="fill" className="h-4 w-4 text-fg-subtle" />
                  Product Information
                </h2>
                <p className="text-xs text-fg-muted">
                  Catalog details extracted from the e-commerce store. Review and adjust fields if necessary.
                </p>
              </div>

              <div className="space-y-5 p-5">
                {/* Title */}
                <FieldRow label="Product Title" required>
                  <Input
                    id="product-title"
                    value={draft.title}
                    onChange={(e) => set('title', e.target.value)}
                    placeholder="e.g. Height Adjustable Desk"
                    disabled={success}
                    required
                  />
                </FieldRow>

                {/* Brand + Merchant */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FieldRow label="Brand">
                    <Input
                      id="product-brand"
                      value={draft.brand}
                      onChange={(e) => set('brand', e.target.value)}
                      placeholder="e.g. AmazonBasics"
                      disabled={success}
                    />
                  </FieldRow>
                  <FieldRow label="Merchant" required>
                    <Select
                      id="product-merchant"
                      options={merchants.map((m) => ({ label: m.name, value: m.id }))}
                      value={draft.merchantId}
                      onChange={(e) => set('merchantId', e.target.value)}
                      disabled={success}
                    />
                  </FieldRow>
                </div>

                {/* Category + Subcategory */}
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <FieldRow label="Category">
                    <Select
                      id="product-category"
                      options={[
                        { label: 'Select category…', value: '' },
                        ...categories.map((c) => ({ label: c.name, value: c.id })),
                      ]}
                      value={draft.categoryId}
                      onChange={(e) => {
                        set('categoryId', e.target.value)
                        set('subcategoryId', '')
                      }}
                      disabled={success}
                    />
                  </FieldRow>
                  <FieldRow label="Subcategory">
                    <Select
                      id="product-subcategory"
                      options={[
                        { label: 'None', value: '' },
                        ...(activeParent?.children?.map((sub) => ({
                          label: sub.name,
                          value: sub.id,
                        })) || []),
                      ]}
                      value={draft.subcategoryId}
                      onChange={(e) => set('subcategoryId', e.target.value)}
                      disabled={!draft.categoryId || success}
                    />
                  </FieldRow>
                </div>

                {/* Images gallery list */}
                <div className="flex flex-col gap-2">
                  <span className="nums text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">
                    Extracted Gallery Images ({draft.images.length})
                  </span>
                  {draft.images.length > 0 ? (
                    <div className="flex flex-wrap gap-2.5">
                      {draft.images.map((img, idx) => (
                        <div
                          key={idx}
                          onClick={() => set('imageUrl', img)}
                          className={cn(
                            'group relative h-16 w-16 cursor-pointer overflow-hidden rounded-xl border p-0.5 transition-all hover:scale-[1.03]',
                            draft.imageUrl === img ? 'border-accent ring-2 ring-accent/30' : 'border-hairline'
                          )}
                        >
                          <img src={img} className="h-full w-full rounded-lg object-cover" />
                          {draft.imageUrl === img && (
                            <span className="absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[8px] font-black text-black">
                              ★
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-fg-subtle italic">No images extracted yet.</p>
                  )}
                  <div className="mt-2">
                    <FieldRow label="Or Primary Image URL Override">
                      <Input
                        id="product-image"
                        value={draft.imageUrl}
                        onChange={(e) => set('imageUrl', e.target.value)}
                        placeholder="https://example.com/product-photo.jpg"
                        disabled={success}
                      />
                    </FieldRow>
                  </div>
                </div>

                {/* Description */}
                <FieldRow label="Description">
                  <textarea
                    id="product-description"
                    value={draft.description}
                    onChange={(e) => set('description', e.target.value)}
                    rows={4}
                    placeholder="Product details and key specifications."
                    disabled={success}
                    className="w-full rounded-xl border border-hairline bg-surface px-3.5 py-2.5 text-xs text-fg placeholder:text-fg-subtle focus:border-accent/40 focus:outline-none disabled:opacity-50 leading-relaxed"
                  />
                </FieldRow>

                {/* Key Features List */}
                {draft.features.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <span className="nums text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">
                      Key Features
                    </span>
                    <ul className="list-inside list-disc space-y-1 rounded-xl bg-shell p-3 text-xs text-fg-muted">
                      {draft.features.map((feat, idx) => (
                        <li key={idx} className="leading-relaxed">{feat}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Rating, Reviews, Stock */}
                <div className="grid grid-cols-3 gap-5">
                  <FieldRow label="Rating">
                    <Input
                      id="product-rating"
                      type="number"
                      step="0.1"
                      min="0"
                      max="5"
                      value={draft.rating}
                      onChange={(e) => set('rating', Number(e.target.value))}
                      disabled={success}
                    />
                  </FieldRow>
                  <FieldRow label="Reviews">
                    <Input
                      id="product-reviews"
                      type="number"
                      min="0"
                      value={draft.reviewCount}
                      onChange={(e) => set('reviewCount', Number(e.target.value))}
                      disabled={success}
                    />
                  </FieldRow>
                  <FieldRow label="Stock Status">
                    <Select
                      id="product-stock"
                      options={[
                        { label: 'In Stock', value: 'in_stock' },
                        { label: 'Out of Stock', value: 'out_of_stock' },
                      ]}
                      value={draft.stockStatus}
                      onChange={(e) => set('stockStatus', e.target.value)}
                      disabled={success}
                    />
                  </FieldRow>
                </div>
              </div>
            </Card>

            {/* ---- Deal & Pricing ---- */}
            <Card>
              <div className="border-b border-hairline px-5 py-4">
                <h2 className="flex items-center gap-2 text-sm font-bold text-fg">
                  <Tag weight="fill" className="h-4 w-4 text-accent" />
                  Deal &amp; Pricing
                </h2>
              </div>

              <div className="space-y-5 p-5">
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
                  <FieldRow label="Original Price">
                    <Input
                      id="deal-original-price"
                      type="number"
                      step="0.01"
                      min="0"
                      value={draft.originalPrice}
                      onChange={(e) => set('originalPrice', e.target.value)}
                      placeholder="29.99"
                      disabled={success}
                    />
                    <span className="text-[10px] text-fg-muted">
                      Leave blank to auto-calculate (+20%)
                    </span>
                  </FieldRow>
                  <FieldRow label="Sale Price" required>
                    <Input
                      id="deal-sale-price"
                      type="number"
                      step="0.01"
                      min="0"
                      value={draft.salePrice}
                      onChange={(e) => set('salePrice', e.target.value)}
                      placeholder="19.99"
                      disabled={success}
                      required
                    />
                  </FieldRow>
                  <FieldRow label="Deal Score (0–100)">
                    <Input
                      id="deal-score"
                      type="number"
                      step="1"
                      min="0"
                      max="100"
                      value={draft.dealScore}
                      onChange={(e) => set('dealScore', e.target.value)}
                      placeholder="80"
                      disabled={success}
                    />
                  </FieldRow>
                </div>

                <FieldRow label="Affiliate / Product URL">
                  <Input
                    id="deal-affiliate-url"
                    value={draft.affiliateUrl}
                    onChange={(e) => set('affiliateUrl', e.target.value)}
                    placeholder="https://merchant.com/product?ref=alra"
                    disabled={success}
                  />
                  <span className="text-[10px] text-fg-muted">
                    Direct purchase URL. Leave blank to use the merchant&apos;s default affiliate link.
                  </span>
                </FieldRow>
              </div>
            </Card>
          </div>

          {/* ==================== RIGHT COLUMN: Live Preview ==================== */}
          <div className="flex flex-col gap-6 lg:sticky lg:top-28 lg:self-start">
            <Card>
              <div className="border-b border-hairline px-5 py-3.5">
                <h3 className="nums text-[10px] font-bold uppercase tracking-[0.14em] text-fg-subtle">
                  Live Preview
                </h3>
              </div>
              <div className="space-y-4 p-5">
                {/* Mini image */}
                {draft.imageUrl.trim() ? (
                  <div className="aspect-[16/10] overflow-hidden rounded-xl border border-hairline bg-surface-2">
                    <img
                      src={draft.imageUrl.trim()}
                      alt="Product preview"
                      className="h-full w-full object-cover"
                      onError={(e) => {
                        ;(e.currentTarget.parentElement as HTMLElement).classList.add('hidden')
                      }}
                    />
                  </div>
                ) : (
                  <div className="flex aspect-[16/10] items-center justify-center rounded-xl border border-dashed border-hairline bg-shell text-fg-subtle">
                    <ImageSquare weight="thin" className="h-10 w-10 opacity-40" />
                  </div>
                )}

                {/* Title */}
                <div>
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-fg">
                    {draft.title || 'Product title'}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-xs text-fg-muted">
                    {draft.brand && <span>{draft.brand}</span>}
                    {draft.brand && activeParent && <span>·</span>}
                    {activeParent && <span>{activeParent.name}</span>}
                  </div>
                </div>

                {/* Rating */}
                <div className="flex items-center gap-1 text-xs">
                  <Star weight="fill" className="h-3 w-3 text-amber-400" />
                  <span className="nums font-medium text-fg">{draft.rating}</span>
                  <span className="text-fg-subtle">({draft.reviewCount} reviews)</span>
                </div>

                {/* Price block */}
                <div className="rounded-xl border border-hairline bg-shell p-4">
                  {hasPricing ? (
                    <div className="space-y-2">
                      <div className="flex items-end justify-between gap-2">
                        <div className="flex flex-col">
                          {origPrice > 0 && (
                            <span className="nums text-xs text-fg-subtle line-through">
                              {formatPrice(origPrice)}
                            </span>
                          )}
                          <span className="nums text-2xl font-bold text-fg">
                            {formatPrice(salePriceNum)}
                          </span>
                        </div>
                        {discount > 0 && (
                          <span className="rounded-md bg-accent px-2 py-1 nums text-xs font-bold text-black">
                            -{discount}%
                          </span>
                        )}
                      </div>
                      {savings > 0 && (
                        <div className="flex items-center gap-1 text-sm font-semibold text-accent-deep dark:text-accent">
                          <TrendDown weight="bold" className="h-3.5 w-3.5" />
                          Save {formatPrice(savings)}
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="text-center text-xs text-fg-subtle italic">
                      Enter a sale price to see pricing
                    </p>
                  )}
                </div>

                {/* Deal score */}
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-fg-muted">Deal Score</span>
                  <span className="nums font-bold text-fg">
                    {Number(draft.dealScore) || 0}
                    <span className="text-fg-subtle font-normal">/100</span>
                  </span>
                </div>

                {/* Score bar */}
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${Math.min(100, Math.max(0, Number(draft.dealScore) || 0))}%` }}
                  />
                </div>
              </div>
            </Card>

            {/* Actions */}
            <div className="flex flex-col gap-3">
              <Button
                type="submit"
                disabled={submitting || success}
                className="w-full py-3.5 text-sm"
              >
                {submitting ? (
                  <>
                    <CircleNotch weight="bold" className="h-4 w-4 animate-spin" />
                    Creating…
                  </>
                ) : success ? (
                  <>
                    <CheckCircle weight="fill" className="h-4 w-4" />
                    Created!
                  </>
                ) : (
                  'Create Product & Deal'
                )}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => navigate(-1)}
                disabled={submitting}
                className="w-full"
              >
                Cancel
              </Button>
            </div>
          </div>

        </div>
      </form>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Field row helper
// ---------------------------------------------------------------------------

function FieldRow({
  label,
  required,
  children,
}: {
  label: string
  required?: boolean
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="nums text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">
        {label}
        {required && <span className="ml-0.5 text-danger">*</span>}
      </label>
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Progress checklist step helper
// ---------------------------------------------------------------------------

function ProgressStep({
  label,
  status,
}: {
  label: string
  status: 'pending' | 'loading' | 'success' | 'error'
}) {
  return (
    <div className="flex items-center justify-between text-xs text-fg-muted">
      <span>{label}</span>
      <span className="flex h-5 w-5 items-center justify-center rounded-full border border-hairline font-semibold">
        {status === 'loading' && (
          <CircleNotch weight="bold" className="h-3.5 w-3.5 animate-spin text-accent" />
        )}
        {status === 'success' && (
          <Check weight="bold" className="h-3.5 w-3.5 text-accent" />
        )}
        {status === 'error' && (
          <X weight="bold" className="h-3.5 w-3.5 text-danger" />
        )}
        {status === 'pending' && <span className="text-fg-subtle">-</span>}
      </span>
    </div>
  )
}
