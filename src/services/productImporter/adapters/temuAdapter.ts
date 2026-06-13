import type { ExtractedProduct } from '../productNormalizer'
import { genericAdapter } from './genericAdapter'

export function temuAdapter(html: string, url: string): Partial<ExtractedProduct> {
  // Extract base info via generic meta parser
  const base = genericAdapter(html, url)
  
  return {
    ...base,
    merchant: 'Temu',
  }
}
