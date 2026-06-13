import type { ExtractedProduct } from '../productNormalizer'
import { genericAdapter } from './genericAdapter'

export function ebayAdapter(html: string, url: string): Partial<ExtractedProduct> {
  const base = genericAdapter(html, url)
  
  // Custom parser to check for eBay-specific price selectors if meta price fails
  if (!base.price) {
    const parser = new DOMParser()
    const doc = parser.parseFromString(html, 'text/html')
    const priceText = 
      doc.querySelector('.x-price-primary')?.textContent?.trim() ||
      doc.querySelector('#prcIsum')?.textContent?.trim() ||
      ''
    if (priceText) {
      const match = priceText.match(/[\d,.]+/)
      if (match) base.price = match[0].replace(/,/g, '')
    }
  }

  return {
    ...base,
    merchant: 'eBay',
  }
}
