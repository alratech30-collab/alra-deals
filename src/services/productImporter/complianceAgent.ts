import type { ExtractedProduct } from './productNormalizer'

export interface ComplianceResult {
  passed: boolean
  reasons: string[]
}

const PROHIBITED_KEYWORDS = [
  'gun', 'weapon', 'ammo', 'ammunition', 'knife', 'sword', 'drug', 'marijuana', 'cannabis',
  'cocaine', 'heroin', 'ecstasy', 'tobacco', 'cigarette', 'vape', 'nicotine', 'alcohol',
  'beer', 'wine', 'whiskey', 'vodka', 'porn', 'adult', 'sex toy', 'erotic'
]

export function checkCompliance(product: ExtractedProduct): ComplianceResult {
  const reasons: string[] = []
  
  // 1. Title Validation
  if (!product.title.trim()) {
    reasons.push('Product title is empty.')
  }
  
  // 2. Keyword Scan
  const textToScan = `${product.title} ${product.description} ${product.features.join(' ')}`.toLowerCase()
  for (const keyword of PROHIBITED_KEYWORDS) {
    const regex = new RegExp(`\\b${keyword}\\b`, 'i')
    if (regex.test(textToScan)) {
      reasons.push(`Contains prohibited keyword: "${keyword}".`)
    }
  }
  
  // 3. Price Validation
  if (product.price) {
    const p = parseFloat(product.price)
    if (isNaN(p) || p <= 0) {
      reasons.push('Price must be greater than 0.')
    }
  }

  return {
    passed: reasons.length === 0,
    reasons,
  }
}
