// Deterministic hashing helpers for dedup keys.
//
// fingerprint = md5(lower(trim(merchant)) || '|' || lower(trim(title)))
// url_hash    = md5(normalized source_url)
//
// NOTE (deviation from spec wording): the spec computes the fingerprint from
// `merchant_id`, but the merchant id is not known until the sync stage resolves
// merchants. We use the normalized merchant *name* instead, which is 1:1 with the
// merchant row (merchants are upserted by name), so the uniqueness guarantee is
// equivalent and stable across runs.

import { crypto } from 'jsr:@std/crypto@1'
import { encodeHex } from 'jsr:@std/encoding@1/hex'

export async function md5(input: string): Promise<string> {
  const data = new TextEncoder().encode(input)
  const digest = await crypto.subtle.digest('MD5', data)
  return encodeHex(new Uint8Array(digest))
}

export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url)
    u.hash = ''
    // Strip common tracking params so the same product URL hashes consistently.
    const drop = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'ref', 'tag']
    for (const k of drop) u.searchParams.delete(k)
    return u.toString().toLowerCase()
  } catch {
    return url.trim().toLowerCase()
  }
}

export async function fingerprintFor(merchantName: string, title: string): Promise<string> {
  return md5(`${merchantName.trim().toLowerCase()}|${title.trim().toLowerCase()}`)
}

export async function urlHashFor(url: string | undefined | null): Promise<string | null> {
  if (!url) return null
  return md5(normalizeUrl(url))
}
