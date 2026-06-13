export interface ExtractedProduct {
  title: string
  brand: string
  merchant: string
  description: string
  images: string[]
  price: string
  originalPrice: string
  currency: string
  rating: string
  reviewCount: string
  availability: string
  category: string
  features: string[]
  specifications: string[]
  productUrl: string
  affiliateUrl: string
}

export function normalizeProduct(raw: Partial<ExtractedProduct>): ExtractedProduct {
  // Helpers to clean values
  const cleanString = (val: any) => (val ? String(val).trim() : '')
  const cleanNumber = (val: any) => {
    if (val == null) return ''
    const cleaned = String(val).replace(/[^0-9.]/g, '')
    const num = parseFloat(cleaned)
    return isNaN(num) ? '' : String(num)
  }

  // Parse list features/specifications
  const parseList = (val: any): string[] => {
    if (!val) return []
    if (Array.isArray(val)) return val.map(cleanString).filter(Boolean)
    return String(val)
      .split('\n')
      .map(cleanString)
      .filter(Boolean)
  }

  // Parse images list
  const parseImages = (val: any): string[] => {
    const list = parseList(val)
    // Filter out invalid URLs or placeholders
    return list.filter((url) => {
      try {
        new URL(url)
        return true
      } catch {
        return false
      }
    })
  }

  // Clean description HTML tags (basic clean)
  const cleanDescription = (desc: any) => {
    const str = cleanString(desc)
    return str
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '') // strip scripts
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, '') // strip styles
      .replace(/\s+/g, ' ') // normalize whitespace
      .trim()
  }

  const normalized: ExtractedProduct = {
    title: cleanString(raw.title).replace(/^[🎉👉⚠️🔥💰✅❌🛒🆕⭐]+\s*/g, ''),
    brand: cleanString(raw.brand),
    merchant: cleanString(raw.merchant),
    description: cleanDescription(raw.description),
    images: parseImages(raw.images),
    price: cleanNumber(raw.price),
    originalPrice: cleanNumber(raw.originalPrice),
    currency: cleanString(raw.currency) || 'USD',
    rating: cleanNumber(raw.rating) || '4.5',
    reviewCount: cleanNumber(raw.reviewCount) || '10',
    availability: cleanString(raw.availability) || 'in_stock',
    category: cleanString(raw.category),
    features: parseList(raw.features),
    specifications: parseList(raw.specifications),
    productUrl: cleanString(raw.productUrl),
    affiliateUrl: cleanString(raw.affiliateUrl),
  }

  // Fallback rating/review normalization
  const ratingNum = parseFloat(normalized.rating)
  if (isNaN(ratingNum) || ratingNum < 0 || ratingNum > 5) {
    normalized.rating = '4.5'
  }
  const reviewNum = parseInt(normalized.reviewCount)
  if (isNaN(reviewNum) || reviewNum < 0) {
    normalized.reviewCount = '10'
  }

  return normalized;
}
