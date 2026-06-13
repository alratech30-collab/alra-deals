import { supabase } from '@/lib/supabase'
import type { ExtractedProduct } from './productNormalizer'

export interface EnhancedProduct {
  seoTitle: string
  shortDescription: string
  description: string
  category: string
  subcategory: string
  tags: string[]
  features: string[]
  benefits: string[]
  dealScore: number
}

export async function enhanceProduct(product: ExtractedProduct): Promise<EnhancedProduct> {
  const { data, error } = await supabase.functions.invoke('import-deal', {
    body: {
      action: 'enhance-product',
      product,
    },
  })
  
  if (error) {
    const msg = error.message ?? String(error)
    if (msg.includes('Failed to send') || msg.includes('FetchError') || msg.includes('TypeError')) {
      throw new Error(
        'Could not reach the AI Enhancement service. Proceeding with fallback extraction values.'
      )
    }
    throw new Error(msg)
  }
  
  if (data?.error) {
    throw new Error(data.error)
  }
  
  return data.enhanced as EnhancedProduct
}
