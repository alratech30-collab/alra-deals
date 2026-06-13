// import-deal — Deno Edge Function for parsing raw pasted affiliate text.
//
// Authorizes the admin caller, queries categories, parses the text via DeepSeek,
// maps it to a RawDeal, runs the Analysis Agent, and runs the Verification Agent to save it.

import 'jsr:@supabase/functions-js@2/edge-runtime.d.ts'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { createServiceClient } from '../_shared/db.ts'
import { analyze } from '../_shared/analysis.ts'
import { upsertDeals } from '../_shared/sync.ts'
import type { RawDeal } from '../_shared/types.ts'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  const authHeader = req.headers.get('Authorization') ?? ''
  if (!authHeader) return json({ error: 'Missing Authorization header' }, 401)

  const url = Deno.env.get('SUPABASE_URL')!
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!

  // 1. Authenticate user via JWT.
  const userClient = createClient(url, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  })
  const { data: userData, error: userErr } = await userClient.auth.getUser()
  if (userErr || !userData.user) return json({ error: 'Invalid or expired session' }, 401)

  // 2. Authorize admin check.
  const db = createServiceClient()
  const { data: profile } = await db
    .from('users')
    .select('role')
    .eq('id', userData.user.id)
    .maybeSingle()
  if (!profile || (profile as { role: string }).role !== 'admin') {
    return json({ error: 'Admin access required' }, 403)
  }

  try {
    const body = await req.json()

    // --- Action: fetch-html (Proxy to resolve CORS) ---
    if (body.action === 'fetch-html') {
      const { url } = body
      if (!url) return json({ error: 'URL is required' }, 400)
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        }
      })
      if (!res.ok) throw new Error(`Failed to fetch URL: ${res.statusText}`)
      const html = await res.text()
      return json({ html })
    }

    // --- Action: enhance-product (DeepSeek AI Enhancement) ---
    const apiKey = Deno.env.get('DEEPSEEK_API_KEY')
    if (!apiKey) throw new Error('Missing DEEPSEEK_API_KEY in function environment')

    if (body.action === 'enhance-product') {
      const { product } = body
      if (!product) return json({ error: 'Product data is required' }, 400)
      const enhanced = await aiEnhanceProduct(product, apiKey)
      return json({ enhanced })
    }

    // --- Action: download-images (Image Download Agent) ---
    if (body.action === 'download-images') {
      const { productId, images } = body
      if (!productId || !images || !Array.isArray(images)) {
        return json({ error: 'productId and images array are required' }, 400)
      }
      const results = await downloadAndStoreImages(db, productId, images)
      return json({ results })
    }

    // --- Default Action: Raw text import ---
    const { rawText, dryRun } = body
    if (!rawText || !rawText.trim()) {
      return json({ error: 'Raw text content is required' }, 400)
    }

    // 3. Fetch all categories to match against.
    const { data: catList, error: catErr } = await db
      .from('categories')
      .select('id, name, slug, parent_id')
      .eq('is_active', true)
    if (catErr) throw new Error(`Failed to load categories: ${catErr.message}`)

    const categoryTaxonomyPrompt = (catList ?? [])
      .map((c) => `- Category: "${c.name}" (ID: ${c.id}, Slug: ${c.slug}, ParentID: ${c.parent_id || 'None'})`)
      .join('\n')

    const prompt = `You are a retail database parser specializing in extracting structured deal information from raw, unstructured text. Parse the following text and extract every attribute.

Raw pasted text:
"""
${rawText}
"""

Available category list in our database:
${categoryTaxonomyPrompt}

Rules:
1. Extract the product title. Remove emojis, deal markers (🎉, 👉, ⚠️), and promotional text. Keep it clean, descriptive, and concise.
2. Extract the sale price as a NUMBER only (no currency symbol). Handle all currency formats:
   - Standard: $19.99, €15, £12.50
   - Prefixed: CA$1.28, AU$9.99, US$5.00, HK$39
   - Bracketed: [CA$1.28], [$5.99]
   - Symbols: ¥, ₹, R$, kr
   - Ranges: take the lowest price
   If the text says "Exclusive deal[CA$1.28]", the sale price is 1.28.
3. Extract the original price if present (numeric only). If not present, set originalPrice to salePrice (they will be the same; the system handles this).
4. Extract the merchant name. If not explicitly named, infer from the URL domain:
   - temu.to or temu.com → "Temu"
   - amazon.com or amzn.to → "Amazon"
   - walmart.com → "Walmart"
   - aliexpress.com → "AliExpress"
   - ebay.com → "eBay"
   - Otherwise, extract the domain name and capitalize it. If no URL, use "Online Store".
5. Extract the brand name if mentioned; otherwise return an empty string.
6. Write a clean, concise product description from the available info. Include key features, materials, or selling points mentioned in the text.
7. Extract the deal source URL / affiliate link. Look for patterns like "item link:", "👉", or any https:// URL in the text.
8. Match the product to the most specific category in the "Available category list" above. Choose a subcategory (having a ParentID) if possible, otherwise choose a parent category.
   - Set "category_id" to the ID of the matched category (if parent category matched) or the ID of its parent (if subcategory matched).
   - Set "subcategory_id" to the ID of the matched subcategory (if a subcategory was matched), otherwise null.
   - Set "category_name" to one of these legacy categories that best fits the product: "Tech", "Fashion", "Gaming", "Home", "Software", "Travel" (default to "Tech").
9. Generate 3-5 tags representing the product attributes, materials, or features (e.g. ["Storage", "Rack", "Organizer"]).

Respond strictly with valid JSON conforming to this schema:
{
  "title": "string",
  "originalPrice": number,
  "salePrice": number,
  "merchantName": "string",
  "brand": "string | null",
  "description": "string",
  "sourceUrl": "string | null",
  "category_id": "string | null",
  "subcategory_id": "string | null",
  "category_name": "string",
  "tags": ["string"]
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
            content: 'You are a precise data extraction agent. Respond strictly in JSON format.'
          },
          { role: 'user', content: prompt }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.1,
      }),
      signal: AbortSignal.timeout(10000), // 10-second timeout
    })

    if (!res.ok) {
      throw new Error(`DeepSeek API failed with status ${res.status}: ${await res.text()}`)
    }

    const bodyData = await res.json()
    const contentStr = bodyData.choices?.[0]?.message?.content
    if (!contentStr) throw new Error('No content returned from DeepSeek API')

    const parsed = JSON.parse(contentStr)

    // 5. Append generated tags to the description.
    let description = (parsed.description ?? '').trim()
    if (parsed.tags && Array.isArray(parsed.tags) && parsed.tags.length > 0) {
      const hashtags = parsed.tags
        .map((t: string) => `#${t.trim().replace(/[^a-zA-Z0-9]/g, '')}`)
        .filter(Boolean)
        .join(' ')
      if (hashtags) {
        description = `${description}\n\nTags: ${hashtags}`
      }
    }

    if (dryRun) {
      return json({
        status: 'success',
        parsed: {
          title: parsed.title || '',
          brand: parsed.brand || '',
          merchantName: parsed.merchantName || '',
          description: description,
          category_id: parsed.category_id || '',
          subcategory_id: parsed.subcategory_id || '',
          category_name: parsed.category_name || 'Tech',
          imageUrl: parsed.imageUrl || '',
          rating: parsed.rating || 4.5,
          review_count: parsed.review_count || 10,
          stock_status: parsed.stock_status || 'in_stock',
          originalPrice: Number(parsed.originalPrice) || Number(parsed.salePrice) || 0,
          salePrice: Number(parsed.salePrice) || 0,
          sourceUrl: parsed.sourceUrl || '',
        }
      })
    }

    // 6. Construct RawDeal.
    const rawDeal: RawDeal = {
      source: 'manual_import',
      externalId: `import_${crypto.randomUUID().slice(0, 8)}`,
      title: parsed.title || 'Manually Imported Deal',
      description,
      brand: parsed.brand || undefined,
      category: parsed.category_name || 'Tech',
      category_id: parsed.category_id || null,
      subcategory_id: parsed.subcategory_id || null,
      merchantName: parsed.merchantName || 'Online Store',
      originalPrice: Number(parsed.originalPrice) || Number(parsed.salePrice) || 0,
      salePrice: Number(parsed.salePrice) || 0,
      sourceUrl: parsed.sourceUrl || undefined,
      expiresAt: new Date(Date.now() + 14 * 86_400_000).toISOString(), // 14-day default
    }

    // 7. Run Analysis Agent (scoring, pros/cons, editorial explanation).
    const analyzed = await analyze(rawDeal)
    if (!analyzed) {
      throw new Error('Deal analysis failed validation check (original price and sale price must be positive, sale price < original price).')
    }

    // 8. Run Verification Agent (sync to DB).
    const syncResult = await upsertDeals(db, [analyzed])

    // 9. Log the action.
    const agentIdRes = await db
      .from('ai_agents')
      .select('id')
      .eq('type', 'Analysis')
      .maybeSingle()
    const agentId = agentIdRes.data?.id
    if (agentId) {
      await db.from('agent_logs').insert({
        agent_id: agentId,
        log_level: 'success',
        message: `Manually imported deal "${analyzed.title}" from raw pasted text. Resolved merchant: "${analyzed.merchantName}".`,
      })
      
      // Update agent count
      const countRes = await db
        .from('ai_agents')
        .select('processed_count')
        .eq('id', agentId)
        .maybeSingle()
      const current = countRes.data?.processed_count ?? 0
      await db
        .from('ai_agents')
        .update({ last_run: new Date().toISOString(), processed_count: current + 1 })
        .eq('id', agentId)
    }

    // 10. Fetch and return the newly created deal.
    const { data: createdDeal, error: dealErr } = await db
      .from('deals')
      .select('id, product_id, original_price, sale_price, discount_percentage, deal_score, affiliate_url, ai_explanation, pros, cons, expires_at, created_at, products(id, title, description, image_url, category, brand, category_id, subcategory_id, rating, review_count, stock_status)')
      .eq('url_hash', analyzed.urlHash)
      .maybeSingle()

    if (dealErr || !createdDeal) {
      return json({
        message: 'Import completed, but failed to retrieve the new record from database.',
        syncResult,
      })
    }

    return json({
      status: 'success',
      deal: {
        id: createdDeal.id,
        title: createdDeal.products?.title ?? '',
        productImage: createdDeal.products?.image_url ?? '',
        category: createdDeal.products?.category ?? 'Tech',
        category_id: createdDeal.products?.category_id ?? null,
        subcategory_id: createdDeal.products?.subcategory_id ?? null,
        rating: Number(createdDeal.products?.rating) || 0,
        review_count: createdDeal.products?.review_count ?? 0,
        stock_status: createdDeal.products?.stock_status ?? 'in_stock',
        brand: createdDeal.products?.brand ?? '',
        merchantId: createdDeal.products?.merchant_id ?? '',
        originalPrice: Number(createdDeal.original_price),
        salePrice: Number(createdDeal.sale_price),
        discountPercent: createdDeal.discount_percentage,
        dealScore: Number(createdDeal.deal_score),
        expiresAt: createdDeal.expires_at,
        description: createdDeal.products?.description ?? '',
        aiExplanation: createdDeal.ai_explanation ?? '',
        pros: createdDeal.pros ?? [],
        cons: createdDeal.cons ?? [],
        createdAt: createdDeal.created_at,
        affiliateUrl: createdDeal.affiliate_url ?? '',
      },
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    return json({ error: message }, 500)
  }
})

// --- Helper Functions ---

async function aiEnhanceProduct(product: any, apiKey: string) {
  const prompt = `You are a professional ecommerce product manager. Clean and optimize this product information:
${JSON.stringify(product, null, 2)}

Generate:
1. SEO optimized title (seoTitle)
2. Short description (shortDescription)
3. Long description (description)
4. Category matching one of these: "Tech", "Fashion", "Gaming", "Home", "Software", "Travel" (category)
5. Subcategory matching the name of a specific subcategory if applicable (subcategory)
6. Tags (array of strings, e.g. ["Storage", "Rack", "Organizer"]) (tags)
7. Key features (array of strings, e.g. ["Height adjustable", "360 rotation"]) (features)
8. Customer benefits (array of strings, e.g. ["Reduces neck strain", "Easy assembly"]) (benefits)
9. Deal quality score (number between 0 and 100) (dealScore)

Return valid JSON only in this format:
{
  "seoTitle": "string",
  "shortDescription": "string",
  "description": "string",
  "category": "string",
  "subcategory": "string",
  "tags": ["string"],
  "features": ["string"],
  "benefits": ["string"],
  "dealScore": number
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
          content: 'You are a professional ecommerce product manager. Respond strictly in JSON format.'
        },
        { role: 'user', content: prompt }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.2,
    }),
    signal: AbortSignal.timeout(10000),
  })

  if (!res.ok) {
    throw new Error(`DeepSeek API failed with status ${res.status}: ${await res.text()}`)
  }

  const body = await res.json()
  const contentStr = body.choices?.[0]?.message?.content
  if (!contentStr) throw new Error('No content returned from DeepSeek API')

  return JSON.parse(contentStr)
}

async function downloadAndStoreImages(db: any, productId: string, images: string[]) {
  const results = []
  for (let i = 0; i < images.length; i++) {
    const url = images[i]
    if (!url || !url.trim()) continue
    try {
      const res = await fetch(url)
      if (!res.ok) throw new Error(`Failed to fetch image: ${res.statusText}`)
      const blob = await res.blob()
      
      // Determine file extension
      let extension = 'jpg'
      const contentType = res.headers.get('content-type') || ''
      if (contentType.includes('png')) extension = 'png'
      else if (contentType.includes('webp')) extension = 'webp'
      else if (contentType.includes('gif')) extension = 'gif'
      else {
        const extMatch = url.split('.').pop()?.split('?')[0]
        if (extMatch && extMatch.length <= 4) extension = extMatch
      }
      
      const storagePath = `products/${productId}/${crypto.randomUUID()}.${extension}`
      
      const { data, error } = await db.storage
        .from('product-images')
        .upload(storagePath, blob, {
          contentType: contentType || 'image/jpeg',
          upsert: true,
        })
      if (error) throw error
      
      const storageUrl = `${Deno.env.get('SUPABASE_URL')}/storage/v1/object/public/product-images/${storagePath}`
      
      const { data: dbRow, error: dbErr } = await db
        .from('product_images')
        .insert({
          product_id: productId,
          url,
          storage_path: storagePath,
          is_primary: i === 0,
          position: i,
        })
        .select()
        .single()
      if (dbErr) throw dbErr
      
      results.push({ url, storagePath, storageUrl, success: true })
    } catch (err) {
      results.push({ url, error: err instanceof Error ? err.message : String(err), success: false })
    }
  }
  return results
}
