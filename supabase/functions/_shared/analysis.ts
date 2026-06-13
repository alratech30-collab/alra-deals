// Analysis agent: scores, classifies, validates and computes dedup keys.
//
// analyze() returns an AnalyzedDeal or null (null = invalid, dropped). The score
// is 0-100 (numeric) as stored in the DB; the UI maps it down where it shows a
// 0-10 meter. We do NOT change UI score semantics here.

import type { AnalyzedDeal, RawDeal } from './types.ts'
import { fingerprintFor, urlHashFor } from './hash.ts'

const VALID_CATEGORIES = ['Tech', 'Fashion', 'Gaming', 'Home', 'Software', 'Travel'] as const
type Category = (typeof VALID_CATEGORIES)[number]

const CATEGORY_KEYWORDS: Record<Category, string[]> = {
  Tech: ['headphone', 'tv', 'charger', 'keyboard', 'laptop', 'phone', 'monitor', 'camera', 'audio', 'usb', 'earbud'],
  Fashion: ['sweater', 'boots', 'jacket', 'shoe', 'apparel', 'wool', 'denim', 'coat', 'dress'],
  Gaming: ['gaming', 'controller', 'console', 'xbox', 'playstation', 'nintendo', 'game'],
  Home: ['vacuum', 'purifier', 'espresso', 'kitchen', 'home', 'mattress', 'cookware', 'blender'],
  Software: ['vpn', 'license', 'subscription', 'cloud', 'backup', 'software', 'app', 'saas'],
  Travel: ['luggage', 'travel', 'suitcase', 'pillow', 'adapter', 'flight', 'hotel', 'carry-on'],
}

function classify(title: string, brand: string | null, hinted?: string): Category {
  if (hinted && (VALID_CATEGORIES as readonly string[]).includes(hinted)) return hinted as Category
  const hay = `${title} ${brand ?? ''}`.toLowerCase()
  for (const cat of VALID_CATEGORIES) {
    if (CATEGORY_KEYWORDS[cat].some((kw) => hay.includes(kw))) return cat
  }
  return 'Tech'
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n))
}

// 0-100 weighted blend, clamped.
function scoreDeal(opts: {
  discountPct: number
  absSavings: number
  merchantTrust: number // 0..1
  hoursToExpiry: number
}): number {
  const discountComponent = clamp(opts.discountPct / 70, 0, 1) * 55
  const savingsComponent = clamp(Math.log10(1 + opts.absSavings) / Math.log10(1 + 1000), 0, 1) * 20
  const trustComponent = clamp(opts.merchantTrust, 0, 1) * 15
  // Fresher (more time left, up to ~14 days) scores higher.
  const freshnessComponent = clamp(opts.hoursToExpiry / (14 * 24), 0, 1) * 10
  return Math.round(clamp(discountComponent + savingsComponent + trustComponent + freshnessComponent, 0, 100))
}

export async function analyze(raw: RawDeal): Promise<AnalyzedDeal | null> {
  const title = (raw.title ?? '').trim()
  const original = Number(raw.originalPrice)
  const sale = Number(raw.salePrice)

  // Validation: drop invalid records (no silent acceptance of garbage).
  if (!title) return null
  if (!raw.merchantName || !raw.merchantName.trim()) return null
  if (!Number.isFinite(original) || original <= 0) return null
  if (!Number.isFinite(sale) || sale <= 0) return null
  if (sale >= original) return null

  const discountPct = Math.round(((original - sale) / original) * 100)
  if (discountPct < 1 || discountPct > 99) return null

  const brand = raw.brand?.trim() || null
  const category = classify(title, brand, raw.category)
  const absSavings = original - sale

  const expiresAt = raw.expiresAt ?? new Date(Date.now() + 7 * 86_400_000).toISOString()
  const hoursToExpiry = Math.max(0, (new Date(expiresAt).getTime() - Date.now()) / 3_600_000)

  const localScore = scoreDeal({
    discountPct,
    absSavings,
    merchantTrust: 0.7, // baseline; refined against merchant.rating during sync if available
    hoursToExpiry,
  })

  const fingerprint = await fingerprintFor(raw.merchantName, title)
  const urlHash = await urlHashFor(raw.sourceUrl)

  const localPros = [
    `${discountPct}% off the original price`,
    `Save $${absSavings.toFixed(2)} versus list`,
  ]
  const localCons = discountPct < 20 ? ['Modest discount versus top deals'] : []
  const localExplanation = `Scored ${localScore}/100: a ${discountPct}% markdown saving $${absSavings.toFixed(2)} from ${raw.merchantName}.`

  let dealScore = localScore
  let aiExplanation = localExplanation
  let pros = localPros
  let cons = localCons

  const apiKey = (globalThis as unknown as { Deno?: { env: { get: (k: string) => string | undefined } } }).Deno?.env.get('DEEPSEEK_API_KEY')
  if (apiKey) {
    try {
      const prompt = `Analyze this shopping deal and return a JSON object with:
- "dealScore": a rating from 0 to 100 based on value, discount, and savings.
- "aiExplanation": a concise, premium editorial financial news-style explanation (1-2 sentences) of why this is a good buy. Avoid AI-cliches, be direct.
- "pros": list of 2-3 specific product or price advantages.
- "cons": list of 1-2 specific disadvantages (or empty array).

Deal Details:
- Title: ${title}
- Brand: ${brand ?? 'N/A'}
- Category: ${category}
- Merchant: ${raw.merchantName}
- Original Price: $${original}
- Sale Price: $${sale}
- Discount: ${discountPct}%
- Description: ${raw.description ?? 'N/A'}

Respond strictly with valid JSON conforming to this schema:
{
  "dealScore": number,
  "aiExplanation": string,
  "pros": string[],
  "cons": string[]
}`

      const res = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model: 'deepseek-chat',
          messages: [
            {
              role: 'system',
              content: 'You are an elite financial news editor and retail analyst. Respond strictly in JSON format.'
            },
            { role: 'user', content: prompt }
          ],
          response_format: { type: 'json_object' },
          temperature: 0.15,
        }),
        signal: AbortSignal.timeout(6000), // 6-second timeout
      })

      if (res.ok) {
        const body = await res.json()
        const contentStr = body.choices?.[0]?.message?.content
        if (contentStr) {
          const parsed = JSON.parse(contentStr)
          if (typeof parsed.dealScore === 'number') {
            dealScore = clamp(Math.round(parsed.dealScore), 0, 100)
          }
          if (typeof parsed.aiExplanation === 'string' && parsed.aiExplanation.trim()) {
            aiExplanation = parsed.aiExplanation.trim()
          }
          if (Array.isArray(parsed.pros)) {
            pros = parsed.pros.map(String).filter(Boolean)
          }
          if (Array.isArray(parsed.cons)) {
            cons = parsed.cons.map(String).filter(Boolean)
          }
        }
      } else {
        console.warn(`DeepSeek API failed with status ${res.status}: ${await res.text()}`)
      }
    } catch (err) {
      console.warn(`DeepSeek API error (falling back to local analysis): ${err instanceof Error ? err.message : String(err)}`)
    }
  }

  return {
    source: raw.source,
    externalId: raw.externalId,
    title,
    description: raw.description?.trim() || `${title} from ${raw.merchantName}.`,
    imageUrl: raw.imageUrl || `https://picsum.photos/seed/${encodeURIComponent(fingerprint)}/800/600`,
    brand,
    category,
    category_id: raw.category_id ?? null,
    subcategory_id: raw.subcategory_id ?? null,
    merchantName: raw.merchantName.trim(),
    originalPrice: Math.round(original * 100) / 100,
    salePrice: Math.round(sale * 100) / 100,
    discountPercentage: discountPct,
    dealScore,
    aiExplanation,
    pros,
    cons,
    affiliateUrl: raw.affiliateUrl || raw.sourceUrl || '',
    sourceUrl: raw.sourceUrl ?? null,
    urlHash,
    fingerprint,
    expiresAt,
  }
}

// De-duplicate within a single batch by fingerprint (keep the highest score).
export function dedupeBatch(deals: AnalyzedDeal[]): AnalyzedDeal[] {
  const byFingerprint = new Map<string, AnalyzedDeal>()
  for (const d of deals) {
    const existing = byFingerprint.get(d.fingerprint)
    if (!existing || d.dealScore > existing.dealScore) byFingerprint.set(d.fingerprint, d)
  }
  return [...byFingerprint.values()]
}
