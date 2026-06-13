// Simulated connector — the active default source until real API keys are added
// through the admin dashboard. Generates a deterministic-but-varied batch of
// raw deals so the full pipeline (scrape -> analyze -> sync) can be exercised
// end-to-end without external dependencies.

import type { DealSourceConnector, DealSourceRow, RawDeal } from '../types.ts'

const MERCHANTS = [
  'Amazon',
  'Best Buy',
  'Walmart',
  'Target',
  'Newegg',
  'B&H Photo',
]

const CATALOG: Record<string, { titles: string[]; brands: string[] }> = {
  Tech: {
    titles: ['Wireless Noise-Cancelling Headphones', '4K OLED Smart TV 55"', 'USB-C Fast Charger 65W', 'Mechanical Keyboard RGB'],
    brands: ['Sony', 'LG', 'Anker', 'Keychron'],
  },
  Fashion: {
    titles: ['Merino Wool Sweater', 'Leather Chelsea Boots', 'Down Puffer Jacket'],
    brands: ['Uniqlo', 'Clarks', 'Patagonia'],
  },
  Gaming: {
    titles: ['Wireless Gaming Controller', 'RGB Gaming Mouse', '1TB NVMe Game Drive'],
    brands: ['Xbox', 'Logitech', 'Samsung'],
  },
  Home: {
    titles: ['Robot Vacuum with Mapping', 'Air Purifier HEPA', 'Espresso Machine'],
    brands: ['iRobot', 'Levoit', 'Breville'],
  },
  Software: {
    titles: ['Annual VPN Subscription', 'Cloud Backup 2TB Plan', 'Photo Editor Pro License'],
    brands: ['NordVPN', 'Backblaze', 'Affinity'],
  },
  Travel: {
    titles: ['Carry-On Hardshell Luggage', 'Noise-Isolating Travel Pillow', 'Universal Travel Adapter'],
    brands: ['Away', 'Cabeau', 'Epicka'],
  },
}

// Small seeded PRNG so a single run is varied but each item is internally consistent.
function rng(seed: number): () => number {
  let s = seed % 2147483647
  if (s <= 0) s += 2147483646
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

export const simulatedConnector: DealSourceConnector = {
  slug: 'simulated',
  // deno-lint-ignore require-await
  async fetchDeals(config: Record<string, unknown>, _credentials, source: DealSourceRow): Promise<RawDeal[]> {
    const maxItems = Number(config?.max_items ?? 12)
    const categories =
      Array.isArray(config?.categories) && config.categories.length > 0
        ? (config.categories as string[])
        : Object.keys(CATALOG)

    // Day-stable seed so re-runs on the same day produce the same external_ids
    // (which is what proves idempotency through the dedup keys).
    const day = new Date().toISOString().slice(0, 10)
    const rand = rng(hashSeed(day + source.slug))

    const deals: RawDeal[] = []
    for (let i = 0; i < maxItems; i++) {
      const category = categories[i % categories.length]
      const cat = CATALOG[category] ?? CATALOG.Tech
      const title = cat.titles[Math.floor(rand() * cat.titles.length)]
      const brand = cat.brands[Math.floor(rand() * cat.brands.length)]
      const merchant = MERCHANTS[Math.floor(rand() * MERCHANTS.length)]

      const original = Math.round((40 + rand() * 1200) * 100) / 100
      const discountPct = 10 + Math.floor(rand() * 60) // 10%..69%
      const sale = Math.round(original * (1 - discountPct / 100) * 100) / 100

      // Stable external id per (category,title,merchant) so a second run upserts
      // the same product/deal instead of creating duplicates.
      const externalId = `sim-${slugify(category)}-${slugify(title)}-${slugify(merchant)}`

      deals.push({
        source: source.slug,
        externalId,
        title: `${brand} ${title}`,
        description: `${brand} ${title} available from ${merchant}. Verified ${discountPct}% markdown sourced by the discovery agent.`,
        imageUrl: `https://picsum.photos/seed/${externalId}/800/600`,
        brand,
        category,
        merchantName: merchant,
        originalPrice: original,
        salePrice: sale,
        currency: 'USD',
        sourceUrl: `https://example.com/${slugify(merchant)}/${externalId}`,
        affiliateUrl: `https://example.com/${slugify(merchant)}/${externalId}?ref=alra`,
        expiresAt: new Date(Date.now() + (3 + Math.floor(rand() * 14)) * 86_400_000).toISOString(),
      })
    }
    return deals
  },
}

function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
}

function hashSeed(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h) || 1
}
