import type { ExtractedProduct } from '../productNormalizer'

export function genericAdapter(html: string, url: string): Partial<ExtractedProduct> {
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')
  
  const getMeta = (query: string): string => {
    return doc.querySelector(query)?.getAttribute('content')?.trim() || ''
  }

  // Parse title
  const title = 
    getMeta('meta[property="og:title"]') ||
    getMeta('meta[name="twitter:title"]') ||
    doc.querySelector('title')?.textContent?.trim() ||
    ''

  // Parse description
  const description = 
    getMeta('meta[property="og:description"]') ||
    getMeta('meta[name="description"]') ||
    getMeta('meta[name="twitter:description"]') ||
    ''

  // Parse images
  const images: string[] = []
  const ogImg = getMeta('meta[property="og:image"]')
  if (ogImg) images.push(ogImg)
  
  const twitterImg = getMeta('meta[name="twitter:image"]')
  if (twitterImg && !images.includes(twitterImg)) images.push(twitterImg)

  // Scan all page images as potential galleries
  const pageImgs = Array.from(doc.querySelectorAll('img'))
    .map((img) => img.src || img.getAttribute('data-src'))
    .filter((src): src is string => {
      if (!src) return false
      try {
        const u = new URL(src, url)
        return u.protocol.startsWith('http')
      } catch {
        return false
      }
    })
  
  pageImgs.forEach((src) => {
    const absUrl = new URL(src, url).href
    if (!images.includes(absUrl)) images.push(absUrl)
  })

  // Parse price (look for Schema.org or meta price tags)
  let price = 
    getMeta('meta[property="product:sale_price:amount"]') ||
    getMeta('meta[property="product:price:amount"]') ||
    getMeta('meta[itemprop="price"]') ||
    ''

  let originalPrice = 
    getMeta('meta[property="product:original_price:amount"]') ||
    ''

  let currency = 
    getMeta('meta[property="product:sale_price:currency"]') ||
    getMeta('meta[property="product:price:currency"]') ||
    getMeta('meta[itemprop="priceCurrency"]') ||
    'USD'

  // Attempt JSON-LD Schema.org parsing
  try {
    const jsonLdElements = doc.querySelectorAll('script[type="application/ld+json"]')
    for (const el of Array.from(jsonLdElements)) {
      const parsed = JSON.parse(el.textContent || '{}')
      const searchSchema = (obj: any): any => {
        if (!obj || typeof obj !== 'object') return null
        if (obj['@type'] === 'Product' || obj['@type'] === 'http://schema.org/Product') return obj
        for (const k of Object.keys(obj)) {
          const res = searchSchema(obj[k])
          if (res) return res
        }
        return null
      }
      
      const productSchema = searchSchema(parsed)
      if (productSchema) {
        if (!price && productSchema.offers) {
          const offers = productSchema.offers
          if (Array.isArray(offers)) {
            const activeOffer = offers[0]
            if (activeOffer) {
              price = activeOffer.price || activeOffer.priceVal
              currency = activeOffer.priceCurrency || currency
            }
          } else {
            price = offers.price || offers.priceVal
            currency = offers.priceCurrency || currency
          }
        }
        break
      }
    }
  } catch {
    // skip JSON-LD errors
  }

  // Parse availability
  const availabilityText = 
    getMeta('meta[property="product:availability"]') ||
    getMeta('meta[itemprop="availability"]') ||
    ''
  const availability = availabilityText.toLowerCase().includes('out') ? 'out_of_stock' : 'in_stock'

  // Parse merchant from URL hostname
  let merchant = 'Online Store'
  try {
    const host = new URL(url).hostname.replace('www.', '')
    merchant = host.charAt(0).toUpperCase() + host.slice(1)
  } catch {
    // keep default
  }

  return {
    title,
    merchant,
    description,
    images: images.slice(0, 5), // limit gallery images to 5
    price,
    originalPrice,
    currency,
    availability,
    productUrl: url,
  }
}
