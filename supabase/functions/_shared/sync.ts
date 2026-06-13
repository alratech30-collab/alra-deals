// Sync agent: idempotent, batched upserts into Supabase.
//
// Order: resolve merchants (cached) -> upsert products (onConflict fingerprint)
// -> upsert deals (onConflict source,external_id). Unique constraints + upsert
// make re-runs idempotent (no duplicates). All writes are batched (no row-by-row).

import type { SupabaseClient } from './db.ts'
import type { AnalyzedDeal } from './types.ts'

export interface SyncResult {
  merchantsCreated: number
  productsUpserted: number
  dealsUpserted: number
}

interface MerchantRow {
  id: string
  name: string
}

const CATEGORY_FOR_MERCHANT = 'Tech'

async function resolveMerchants(
  db: SupabaseClient,
  names: string[],
): Promise<{ map: Map<string, string>; created: number }> {
  const map = new Map<string, string>()
  const unique = [...new Set(names.map((n) => n.trim()).filter(Boolean))]
  if (unique.length === 0) return { map, created: 0 }

  const { data: existing, error } = await db
    .from('merchants')
    .select('id, name')
    .in('name', unique)
  if (error) throw new Error(`merchant lookup failed: ${error.message}`)

  for (const m of (existing ?? []) as MerchantRow[]) {
    if (!map.has(m.name)) map.set(m.name, m.id)
  }

  const missing = unique.filter((n) => !map.has(n))
  if (missing.length > 0) {
    const rows = missing.map((name) => ({
      name,
      category: CATEGORY_FOR_MERCHANT,
      website_url: 'https://example.com',
      affiliate_link: 'https://example.com',
      rating: 4.0,
      verified: false,
      is_active: true,
      joined_at: new Date().toISOString(),
    }))
    const { data: inserted, error: insErr } = await db
      .from('merchants')
      .insert(rows)
      .select('id, name')
    if (insErr) throw new Error(`merchant insert failed: ${insErr.message}`)
    for (const m of (inserted ?? []) as MerchantRow[]) map.set(m.name, m.id)
  }

  return { map, created: missing.length }
}

export async function upsertDeals(
  db: SupabaseClient,
  deals: AnalyzedDeal[],
): Promise<SyncResult> {
  if (deals.length === 0) {
    return { merchantsCreated: 0, productsUpserted: 0, dealsUpserted: 0 }
  }

  const merchantNames = deals.map((d) => d.merchantName)
  const { map: merchantMap, created: merchantsCreated } = await resolveMerchants(db, merchantNames)

  // --- Products (batched upsert on fingerprint) ---
  const nowIso = new Date().toISOString()
  const productRows = deals.map((d) => ({
    merchant_id: merchantMap.get(d.merchantName) ?? null,
    title: d.title,
    description: d.description,
    image_url: d.imageUrl,
    category: d.category,
    category_id: d.category_id ?? null,
    subcategory_id: d.subcategory_id ?? null,
    brand: d.brand,
    source: d.source,
    external_id: d.externalId,
    source_url: d.sourceUrl,
    url_hash: d.urlHash,
    fingerprint: d.fingerprint,
    updated_at: nowIso,
  }))

  const { data: productData, error: productErr } = await db
    .from('products')
    .upsert(productRows, { onConflict: 'fingerprint', ignoreDuplicates: false })
    .select('id, fingerprint')
  if (productErr) throw new Error(`product upsert failed: ${productErr.message}`)

  const productByFingerprint = new Map<string, string>()
  for (const p of (productData ?? []) as { id: string; fingerprint: string }[]) {
    productByFingerprint.set(p.fingerprint, p.id)
  }

  // --- Deals (batched upsert on (source, external_id)) ---
  const dealRows = deals
    .map((d) => {
      const productId = productByFingerprint.get(d.fingerprint)
      if (!productId) return null
      return {
        product_id: productId,
        original_price: d.originalPrice,
        sale_price: d.salePrice,
        discount_percentage: d.discountPercentage,
        deal_score: d.dealScore,
        deal_status: 'active',
        affiliate_url: d.affiliateUrl,
        ai_explanation: d.aiExplanation,
        pros: d.pros,
        cons: d.cons,
        source: d.source,
        external_id: d.externalId,
        url_hash: d.urlHash,
        expires_at: d.expiresAt,
        last_seen_at: nowIso,
        updated_at: nowIso,
      }
    })
    .filter((r): r is NonNullable<typeof r> => r !== null)

  const { data: dealData, error: dealErr } = await db
    .from('deals')
    .upsert(dealRows, { onConflict: 'source,external_id', ignoreDuplicates: false })
    .select('id')
  if (dealErr) throw new Error(`deal upsert failed: ${dealErr.message}`)

  return {
    merchantsCreated,
    productsUpserted: (productData ?? []).length,
    dealsUpserted: (dealData ?? []).length,
  }
}
