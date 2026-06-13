import type { ExtractedProduct } from '../productNormalizer'
import { genericAdapter } from './genericAdapter'

export function aliexpressAdapter(html: string, url: string): Partial<ExtractedProduct> {
  const base = genericAdapter(html, url)
  
  return {
    ...base,
    merchant: 'AliExpress',
  }
}
