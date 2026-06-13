// Shared types for the Alra Deals pipeline edge functions.

export interface RawDeal {
  source: string
  externalId: string
  title: string
  description?: string
  imageUrl?: string
  brand?: string
  category?: string
  category_id?: string | null
  subcategory_id?: string | null
  merchantName: string
  originalPrice: number
  salePrice: number
  currency?: string
  sourceUrl?: string
  affiliateUrl?: string
  expiresAt?: string
}

export interface AnalyzedDeal {
  source: string
  externalId: string
  title: string
  description: string
  imageUrl: string
  brand: string | null
  category: string
  category_id?: string | null
  subcategory_id?: string | null
  merchantName: string
  originalPrice: number
  salePrice: number
  discountPercentage: number
  dealScore: number
  aiExplanation: string
  pros: string[]
  cons: string[]
  affiliateUrl: string
  sourceUrl: string | null
  urlHash: string | null
  fingerprint: string
  expiresAt: string
}

export interface DealSourceRow {
  id: string
  name: string
  slug: string
  source_type: string
  enabled: boolean
  config: Record<string, unknown>
  credentials: Record<string, unknown>
  priority: number
}

export interface DealSourceConnector {
  slug: string
  fetchDeals(
    config: Record<string, unknown>,
    credentials: Record<string, unknown>,
    source: DealSourceRow,
  ): Promise<RawDeal[]>
}
