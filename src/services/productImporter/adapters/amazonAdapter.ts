import type { ExtractedProduct } from '../productNormalizer'

export function amazonAdapter(html: string, url: string): Partial<ExtractedProduct> {
  const parser = new DOMParser()
  const doc = parser.parseFromString(html, 'text/html')

  const cleanText = (selector: string): string => {
    return doc.querySelector(selector)?.textContent?.trim() || ''
  }

  // 1. Title
  const title = cleanText('#productTitle') || cleanText('meta[property="og:title"]') || ''

  // 2. Brand
  let brand = cleanText('#bylineInfo') || cleanText('#brand') || ''
  brand = brand.replace(/^(Brand:\s*|Visit the\s*|\s*Store)/gi, '').trim()

  // 3. Price
  // Sale Price could be in .a-price .a-offscreen
  let price = cleanText('.a-price .a-offscreen') || cleanText('#priceblock_ourprice') || cleanText('#priceblock_dealprice')
  
  // Original / List Price
  let originalPrice = cleanText('.a-price.a-text-price span.a-offscreen') || cleanText('#priceblock_listprice')

  // Clean currency and price text
  const cleanPriceStr = (val: string) => {
    const cleaned = val.replace(/[^0-9.]/g, '')
    return parseFloat(cleaned) ? cleaned : ''
  }

  price = cleanPriceStr(price)
  originalPrice = cleanPriceStr(originalPrice)

  // 4. Rating & Reviews
  let rating = cleanText('span.a-icon-alt') || cleanText('.a-icon-star .a-icon-alt')
  if (rating) {
    const match = rating.match(/([\d.]+)\s*out/i)
    rating = match ? match[1] : ''
  }

  let reviewCount = cleanText('#acrCustomerReviewText')
  if (reviewCount) {
    reviewCount = reviewCount.replace(/[^0-9]/g, '')
  }

  // 5. Availability
  const availabilityText = cleanText('#availability')
  const availability = availabilityText.toLowerCase().includes('out of stock') ? 'out_of_stock' : 'in_stock'

  // 6. Description & Bullets
  const description = cleanText('#productDescription')
  const features = Array.from(doc.querySelectorAll('#feature-bullets li span.a-list-item'))
    .map((el) => el.textContent?.trim() || '')
    .filter(Boolean)

  // 7. ASIN (extract from URL)
  let asin = ''
  const asinMatch = url.match(/\/dp\/([A-Z0-9]{10})/i) || url.match(/\/gp\/product\/([A-Z0-9]{10})/i)
  if (asinMatch) asin = asinMatch[1]

  // 8. Images (Main + Gallery)
  const images: string[] = []

  // Main Image from open graph
  const ogImg = doc.querySelector('meta[property="og:image"]')?.getAttribute('content')
  if (ogImg) images.push(ogImg)

  // Main Image from page element
  const landingImg = doc.querySelector('#landingImage')?.getAttribute('src') || doc.querySelector('#imgBlkFront')?.getAttribute('src')
  if (landingImg && !images.includes(landingImg)) images.push(landingImg)

  // Try to parse gallery images from Amazon's image script
  try {
    const scripts = Array.from(doc.querySelectorAll('script'))
    for (const script of scripts) {
      const text = script.textContent || ''
      if (text.includes('colorImages') || text.includes('ImageBlockATF')) {
        // Find urls matching http/https inside quotes that look like amazon images
        const urlRegex = /"hiRes":"(https:\/\/images-na\.ssl-images-amazon\.com\/images\/I\/[^"]+)"|"large":"(https:\/\/images-na\.ssl-images-amazon\.com\/images\/I\/[^"]+)"/g
        let match
        while ((match = urlRegex.exec(text)) !== null) {
          const imgUrl = match[1] || match[2]
          if (imgUrl && !images.includes(imgUrl)) {
            images.push(imgUrl)
          }
        }
      }
    }
  } catch {
    // ignore image script errors
  }

  // Specifications
  const specifications = Array.from(doc.querySelectorAll('#prodDetails tr'))
    .map((row) => {
      const label = row.querySelector('th')?.textContent?.trim() || ''
      const value = row.querySelector('td')?.textContent?.trim() || ''
      return label && value ? `${label}: ${value}` : ''
    })
    .filter(Boolean)

  return {
    title,
    brand,
    merchant: 'Amazon',
    description: description || features.join('\n'),
    images: images.slice(0, 5),
    price,
    originalPrice: originalPrice || price,
    currency: url.includes('.ca') ? 'CAD' : url.includes('.co.uk') ? 'GBP' : 'USD',
    rating,
    reviewCount,
    availability,
    features,
    specifications,
    productUrl: url,
  }
}
