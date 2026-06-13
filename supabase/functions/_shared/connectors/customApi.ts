// Generic custom REST connector — STUB / lightweight implementation.
//
// Reads a base endpoint + optional bearer token from credentials and a mapping
// hint from config. If an `endpoint` is configured it will fetch and best-effort
// map a JSON array of items; otherwise it throws a clear "not configured" error.

import type { DealSourceConnector, DealSourceRow, RawDeal } from '../types.ts'

export const customApiConnector: DealSourceConnector = {
  slug: 'custom_api',
  async fetchDeals(config, credentials, source: DealSourceRow): Promise<RawDeal[]> {
    const endpoint = (credentials?.endpoint ?? config?.endpoint) as string | undefined
    if (!endpoint) {
      throw new Error(
        `Custom API source "${source.name}" is not configured: set an "endpoint" in config or credentials.`,
      )
    }
    const token = credentials?.token as string | undefined
    const res = await fetch(endpoint, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    })
    if (!res.ok) {
      throw new Error(`Custom API source "${source.name}" returned HTTP ${res.status}`)
    }
    const json = await res.json()
    const items: Record<string, unknown>[] = Array.isArray(json) ? json : (json.items ?? [])
    return items.map((it, i) => ({
      source: source.slug,
      externalId: String(it.id ?? it.sku ?? `custom-${i}`),
      title: String(it.title ?? it.name ?? 'Untitled'),
      description: it.description ? String(it.description) : undefined,
      imageUrl: it.image ? String(it.image) : undefined,
      brand: it.brand ? String(it.brand) : undefined,
      category: it.category ? String(it.category) : undefined,
      merchantName: String(it.merchant ?? source.name),
      originalPrice: Number(it.original_price ?? it.list_price ?? 0),
      salePrice: Number(it.sale_price ?? it.price ?? 0),
      sourceUrl: it.url ? String(it.url) : undefined,
      affiliateUrl: it.affiliate_url ? String(it.affiliate_url) : undefined,
      expiresAt: it.expires_at ? String(it.expires_at) : undefined,
    }))
  },
}
