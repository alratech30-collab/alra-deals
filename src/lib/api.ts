// Data layer for Alra Deals.
//
// This module is the single source of data access for the app. It now reads and
// writes through Supabase (Postgres) instead of local mock JSON, while keeping
// the exact same function signatures and return shapes so no UI component had to
// change. The database is normalized (products + deals, users + preferences),
// and these helpers map those rows back into the denormalized domain types the
// components already consume.

import type {
  Agent,
  AgentLog,
  Analytics,
  Category,
  CategoryNode,
  Deal,
  DealQuery,
  LogLevel,
  Merchant,
  NotificationCampaign,
  User,
} from '@/types'

import { supabase } from '@/lib/supabase'

export const CATEGORIES: Category[] = [
  'Tech',
  'Fashion',
  'Gaming',
  'Home',
  'Software',
  'Travel',
]

// --- Row shapes returned by Supabase ---------------------------------------

interface ProductRow {
  id: string
  merchant_id: string
  title: string
  description: string | null
  image_url: string | null
  category: string | null
  category_id: string | null
  subcategory_id: string | null
  rating: number | string | null
  review_count: number | null
  stock_status: string | null
  brand: string | null
}

interface DealRow {
  id: string
  product_id: string
  original_price: number | string
  sale_price: number | string
  discount_percentage: number
  deal_score: number | string
  deal_status: string
  affiliate_url: string | null
  ai_explanation: string | null
  pros: string[] | null
  cons: string[] | null
  featured: boolean
  trending: boolean
  clicks: number
  expires_at: string | null
  created_at: string
  products: ProductRow | null
}

interface MerchantRow {
  id: string
  name: string
  logo_url: string | null
  category: string | null
  affiliate_link: string | null
  affiliate_id: string | null
  rating: number | string | null
  total_deals: number | null
  active_deals: number | null
  revenue_estimate: number | string | null
  click_through_rate: number | string | null
  verified: boolean | null
  joined_at: string | null
}

interface AgentRow {
  id: string
  agent_name: string
  type: string | null
  status: string
  description: string | null
  last_run: string | null
  processed_count: number
  success_rate: number | string | null
  avg_runtime_seconds: number | null
}

interface AgentLogRow {
  id: string
  agent_id: string
  created_at: string
  log_level: string
  message: string
}

interface UserRow {
  id: string
  email: string | null
  full_name: string | null
  avatar_url: string | null
  role: string
  created_at: string
}

interface PreferenceRow {
  user_id: string
  favorite_categories: string[] | null
  email_notifications: boolean
  push_notifications: boolean
  deal_alerts: boolean
  weekly_roundup: boolean
}

interface SavedRow {
  user_id: string
  deal_id: string
  created_at: string
}

interface ViewedRow {
  user_id: string
  deal_id: string
  viewed_at: string
}

interface CampaignRow {
  id: string
  title: string
  channel: string
  status: string
  audience: string | null
  recipients: number
  open_rate: number | string
  scheduled_for: string | null
}

const num = (v: number | string | null | undefined): number => (v == null ? 0 : Number(v))

// --- Mappers ---------------------------------------------------------------

const DEAL_SELECT =
  'id, product_id, original_price, sale_price, discount_percentage, deal_score, deal_status, affiliate_url, ai_explanation, pros, cons, featured, trending, clicks, expires_at, created_at, products(id, merchant_id, title, description, image_url, category, brand, category_id, subcategory_id, rating, review_count, stock_status)'

function mapDeal(r: DealRow): Deal {
  const p = r.products
  return {
    id: r.id,
    title: p?.title ?? 'Untitled deal',
    productImage: p?.image_url ?? '',
    category: (p?.category ?? 'Tech') as Category,
    category_id: p?.category_id ?? null,
    subcategory_id: p?.subcategory_id ?? null,
    rating: num(p?.rating),
    review_count: p?.review_count ?? 0,
    stock_status: p?.stock_status ?? 'in_stock',
    brand: p?.brand ?? '',
    merchantId: p?.merchant_id ?? '',
    originalPrice: num(r.original_price),
    salePrice: num(r.sale_price),
    discountPercent: r.discount_percentage,
    dealScore: num(r.deal_score),
    expiresAt: r.expires_at ?? new Date().toISOString(),
    description: p?.description ?? '',
    aiExplanation: r.ai_explanation ?? '',
    pros: r.pros ?? [],
    cons: r.cons ?? [],
    featured: r.featured,
    trending: r.trending,
    clicks: r.clicks,
    createdAt: r.created_at,
    affiliateUrl: r.affiliate_url ?? '',
  }
}

function mapMerchant(r: MerchantRow): Merchant {
  return {
    id: r.id,
    name: r.name,
    logo: r.logo_url ?? '',
    category: (r.category ?? 'Tech') as Category,
    affiliateUrl: r.affiliate_link ?? '',
    affiliateId: r.affiliate_id ?? '',
    rating: num(r.rating),
    totalDeals: r.total_deals ?? 0,
    activeDeals: r.active_deals ?? 0,
    revenueEstimate: num(r.revenue_estimate),
    clickThroughRate: num(r.click_through_rate),
    joinedAt: r.joined_at ?? new Date().toISOString(),
    verified: Boolean(r.verified),
  }
}

function mapAgent(r: AgentRow): Agent {
  return {
    id: r.id,
    name: r.agent_name,
    type: (r.type ?? 'Discovery') as Agent['type'],
    status: r.status as Agent['status'],
    description: r.description ?? '',
    lastRun: r.last_run ?? new Date().toISOString(),
    dealsProcessed: r.processed_count,
    successRate: num(r.success_rate),
    avgRuntimeSeconds: r.avg_runtime_seconds ?? 0,
  }
}

function mapAgentLog(r: AgentLogRow): AgentLog {
  return {
    id: r.id,
    agentId: r.agent_id,
    timestamp: r.created_at,
    level: r.log_level as LogLevel,
    message: r.message,
  }
}

function mapCampaign(r: CampaignRow): NotificationCampaign {
  return {
    id: r.id,
    title: r.title,
    channel: r.channel as NotificationCampaign['channel'],
    status: r.status as NotificationCampaign['status'],
    audience: r.audience ?? '',
    recipients: r.recipients,
    openRate: num(r.open_rate),
    scheduledFor: r.scheduled_for ?? new Date().toISOString(),
  }
}

function unwrap<T>(data: T | null, error: { message: string } | null): T {
  if (error) throw new Error(error.message)
  return data as T
}

// --- Query helper (preserves original filtering/sorting semantics) ----------

function applyQuery(list: Deal[], query: DealQuery): Deal[] {
  let result = [...list]

  if (query.category && query.category !== 'All') {
    result = result.filter((d) => d.category === query.category)
  }
  if (query.subcategories && query.subcategories.length > 0) {
    result = result.filter((d) => 
      (d.subcategory_id && query.subcategories!.includes(d.subcategory_id)) ||
      (d.category_id && query.subcategories!.includes(d.category_id))
    )
  }
  if (query.brands && query.brands.length > 0) {
    result = result.filter((d) => d.brand && query.brands!.includes(d.brand))
  }
  if (query.stockStatuses && query.stockStatuses.length > 0) {
    result = result.filter((d) => d.stock_status && query.stockStatuses!.includes(d.stock_status))
  }
  if (typeof query.minPrice === 'number') {
    result = result.filter((d) => d.salePrice >= query.minPrice!)
  }
  if (typeof query.maxPrice === 'number') {
    result = result.filter((d) => d.salePrice <= query.maxPrice!)
  }
  if (typeof query.rating === 'number') {
    result = result.filter((d) => d.rating !== undefined && d.rating >= query.rating!)
  }
  if (query.search) {
    const q = query.search.toLowerCase()
    result = result.filter(
      (d) =>
        d.title.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        (d.brand && d.brand.toLowerCase().includes(q)),
    )
  }
  if (typeof query.minDiscount === 'number') {
    result = result.filter((d) => d.discountPercent >= query.minDiscount!)
  }
  if (query.merchantId) {
    result = result.filter((d) => d.merchantId === query.merchantId)
  }

  switch (query.sort) {
    case 'discount':
      result.sort((a, b) => b.discountPercent - a.discountPercent)
      break
    case 'price-low':
      result.sort((a, b) => a.salePrice - b.salePrice)
      break
    case 'price-high':
      result.sort((a, b) => b.salePrice - a.salePrice)
      break
    case 'newest':
      result.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))
      break
    case 'score':
    default:
      result.sort((a, b) => b.dealScore - a.dealScore)
      break
  }

  return result
}

async function fetchAllDeals(): Promise<Deal[]> {
  const { data, error } = await supabase.from('deals').select(DEAL_SELECT)
  const rows = unwrap(data, error) as unknown as DealRow[]
  return rows.map(mapDeal)
}

// --- Deals -----------------------------------------------------------------

export async function getDeals(query: DealQuery = {}): Promise<Deal[]> {
  const deals = await fetchAllDeals()
  let list = deals

  if (query.category && query.category !== 'All') {
    const cats = await getCategories(true)
    const findNode = (nodes: CategoryNode[], val: string): CategoryNode | undefined => {
      for (const n of nodes) {
        if (
          n.slug.toLowerCase() === val.toLowerCase() ||
          n.id === val ||
          n.name.toLowerCase() === val.toLowerCase()
        ) {
          return n
        }
        if (n.children) {
          const res = findNode(n.children, val)
          if (res) return res
        }
      }
      return undefined
    }

    const targetCat = findNode(cats, query.category)
    if (targetCat) {
      const allowedIds = new Set<string>()
      allowedIds.add(targetCat.id)
      const collectIds = (node: CategoryNode) => {
        if (node.children) {
          for (const child of node.children) {
            allowedIds.add(child.id)
            collectIds(child)
          }
        }
      }
      collectIds(targetCat)

      list = list.filter((d) => 
        (d.category_id && allowedIds.has(d.category_id)) ||
        (d.subcategory_id && allowedIds.has(d.subcategory_id)) ||
        d.category.toLowerCase() === targetCat.name.toLowerCase() ||
        d.category.toLowerCase() === query.category?.toLowerCase()
      )
    } else {
      list = list.filter((d) => d.category.toLowerCase() === query.category?.toLowerCase())
    }
  }

  return applyQuery(list, { ...query, category: 'All' })
}

export async function getDealById(id: string): Promise<Deal | undefined> {
  const { data, error } = await supabase
    .from('deals')
    .select(DEAL_SELECT)
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ? mapDeal(data as unknown as DealRow) : undefined
}

export async function getFeaturedDeals(): Promise<Deal[]> {
  const all = await fetchAllDeals()
  return all.filter((d) => d.featured).sort((a, b) => b.dealScore - a.dealScore)
}

export async function getTrendingDeals(): Promise<Deal[]> {
  const all = await fetchAllDeals()
  return all.filter((d) => d.trending).sort((a, b) => b.clicks - a.clicks)
}

export async function getTopPicks(limit = 6): Promise<Deal[]> {
  const all = await fetchAllDeals()
  return [...all].sort((a, b) => b.dealScore - a.dealScore).slice(0, limit)
}

export async function searchDeals(query: DealQuery): Promise<Deal[]> {
  return getDeals(query)
}

export async function getRelatedDeals(id: string, limit = 3): Promise<Deal[]> {
  const all = await fetchAllDeals()
  const current = all.find((d) => d.id === id)
  if (!current) return []
  return all
    .filter((d) => d.id !== id && (d.category_id === current.category_id || d.category === current.category))
    .sort((a, b) => b.dealScore - a.dealScore)
    .slice(0, limit)
}

export async function getDealsByCategory(category: Category): Promise<Deal[]> {
  return getDeals({ category })
}

export async function getSearchSuggestions(term: string): Promise<string[]> {
  const q = term.trim().toLowerCase()
  if (!q) return []
  const all = await fetchAllDeals()
  return all
    .filter((d) => d.title.toLowerCase().includes(q))
    .map((d) => d.title)
    .slice(0, 6)
}

// --- Merchants -------------------------------------------------------------

export async function getMerchants(): Promise<Merchant[]> {
  const { data, error } = await supabase
    .from('merchants')
    .select(
      'id, name, logo_url, category, affiliate_link, affiliate_id, rating, total_deals, active_deals, revenue_estimate, click_through_rate, verified, joined_at',
    )
    .order('created_at', { ascending: true })
  const rows = unwrap(data, error) as unknown as MerchantRow[]
  return rows.map(mapMerchant)
}

export async function getMerchantById(id: string): Promise<Merchant | undefined> {
  const { data, error } = await supabase
    .from('merchants')
    .select(
      'id, name, logo_url, category, affiliate_link, affiliate_id, rating, total_deals, active_deals, revenue_estimate, click_through_rate, verified, joined_at',
    )
    .eq('id', id)
    .maybeSingle()
  if (error) throw new Error(error.message)
  return data ? mapMerchant(data as unknown as MerchantRow) : undefined
}

// --- Agents ----------------------------------------------------------------

export async function getAgents(): Promise<Agent[]> {
  const { data, error } = await supabase
    .from('ai_agents')
    .select(
      'id, agent_name, type, status, description, last_run, processed_count, success_rate, avg_runtime_seconds',
    )
    .order('created_at', { ascending: true })
  const rows = unwrap(data, error) as unknown as AgentRow[]
  return rows.map(mapAgent)
}

export async function getAgentLogs(agentId?: string): Promise<AgentLog[]> {
  let q = supabase
    .from('agent_logs')
    .select('id, agent_id, created_at, log_level, message')
    .order('created_at', { ascending: false })
  if (agentId) q = q.eq('agent_id', agentId)
  const { data, error } = await q
  const rows = unwrap(data, error) as unknown as AgentLogRow[]
  return rows.map(mapAgentLog)
}

// --- Users -----------------------------------------------------------------

function buildUser(
  u: UserRow,
  prefs: PreferenceRow | undefined,
  saved: SavedRow[],
  viewed: ViewedRow[],
): User {
  return {
    id: u.id,
    name: u.full_name ?? (u.email ? u.email.split('@')[0] : 'Member'),
    email: u.email ?? '',
    avatar: u.avatar_url ?? `https://i.pravatar.cc/150?u=${u.id}`,
    role: u.role === 'admin' ? 'admin' : 'member',
    joinedAt: u.created_at,
    preferredCategories: (prefs?.favorite_categories ?? []) as Category[],
    savedDeals: saved.map((s) => ({ dealId: s.deal_id, savedAt: s.created_at })),
    viewedDeals: viewed.map((v) => ({ dealId: v.deal_id, viewedAt: v.viewed_at })),
    notifications: {
      emailDigest: prefs?.email_notifications ?? false,
      priceDrops: prefs?.deal_alerts ?? false,
      weeklyRoundup: prefs?.weekly_roundup ?? false,
      pushAlerts: prefs?.push_notifications ?? false,
    },
  }
}

export async function getUsers(): Promise<User[]> {
  const [usersRes, prefsRes, savedRes, viewedRes] = await Promise.all([
    supabase
      .from('users')
      .select('id, email, full_name, avatar_url, role, created_at')
      .order('created_at', { ascending: true }),
    supabase
      .from('user_preferences')
      .select(
        'user_id, favorite_categories, email_notifications, push_notifications, deal_alerts, weekly_roundup',
      ),
    supabase.from('saved_deals').select('user_id, deal_id, created_at'),
    supabase.from('viewed_deals').select('user_id, deal_id, viewed_at'),
  ])

  const users = unwrap(usersRes.data, usersRes.error) as unknown as UserRow[]
  const prefs = unwrap(prefsRes.data, prefsRes.error) as unknown as PreferenceRow[]
  const saved = unwrap(savedRes.data, savedRes.error) as unknown as SavedRow[]
  const viewed = unwrap(viewedRes.data, viewedRes.error) as unknown as ViewedRow[]

  const prefsByUser = new Map(prefs.map((p) => [p.user_id, p]))
  return users.map((u) =>
    buildUser(
      u,
      prefsByUser.get(u.id),
      saved.filter((s) => s.user_id === u.id),
      viewed.filter((v) => v.user_id === u.id),
    ),
  )
}

export async function getCurrentUser(): Promise<User> {
  const { data: authData } = await supabase.auth.getUser()
  const authUser = authData.user
  if (!authUser) throw new Error('Not authenticated')

  const [userRes, prefsRes, savedRes, viewedRes] = await Promise.all([
    supabase
      .from('users')
      .select('id, email, full_name, avatar_url, role, created_at')
      .eq('id', authUser.id)
      .maybeSingle(),
    supabase
      .from('user_preferences')
      .select(
        'user_id, favorite_categories, email_notifications, push_notifications, deal_alerts, weekly_roundup',
      )
      .eq('user_id', authUser.id)
      .maybeSingle(),
    supabase.from('saved_deals').select('user_id, deal_id, created_at').eq('user_id', authUser.id),
    supabase.from('viewed_deals').select('user_id, deal_id, viewed_at').eq('user_id', authUser.id),
  ])

  const u = (userRes.data as unknown as UserRow | null) ?? {
    id: authUser.id,
    email: authUser.email ?? '',
    full_name: (authUser.user_metadata?.full_name as string) ?? null,
    avatar_url: (authUser.user_metadata?.avatar_url as string) ?? null,
    role: 'member',
    created_at: authUser.created_at ?? new Date().toISOString(),
  }
  const prefs = (prefsRes.data as unknown as PreferenceRow | null) ?? undefined
  const saved = (savedRes.data as unknown as SavedRow[] | null) ?? []
  const viewed = (viewedRes.data as unknown as ViewedRow[] | null) ?? []

  return buildUser(u, prefs, saved, viewed)
}

// --- Notifications ---------------------------------------------------------

export async function getCampaigns(): Promise<NotificationCampaign[]> {
  const { data, error } = await supabase
    .from('notification_campaigns')
    .select('id, title, channel, status, audience, recipients, open_rate, scheduled_for')
    .order('scheduled_for', { ascending: false })
  const rows = unwrap(data, error) as unknown as CampaignRow[]
  return rows.map(mapCampaign)
}

// --- Analytics -------------------------------------------------------------

function startOfUtcDay(d = new Date()): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))
}

function countDealsPublishedToday(deals: Deal[]): number {
  const start = startOfUtcDay().getTime()
  return deals.filter((d) => new Date(d.createdAt).getTime() >= start).length
}

function averageMerchantCtr(merchants: Merchant[]): number {
  if (merchants.length === 0) return 0
  const sum = merchants.reduce((s, m) => s + m.clickThroughRate, 0)
  return Number((sum / merchants.length).toFixed(1))
}

function dealsUploadedByDay(deals: Deal[], days: number): { date: string; value: number }[] {
  const today = startOfUtcDay()
  const points: { date: string; value: number }[] = []
  for (let i = days - 1; i >= 0; i--) {
    const dayStart = new Date(today)
    dayStart.setUTCDate(today.getUTCDate() - i)
    const dayEnd = new Date(dayStart)
    dayEnd.setUTCDate(dayStart.getUTCDate() + 1)
    const value = deals.filter((d) => {
      const t = new Date(d.createdAt).getTime()
      return t >= dayStart.getTime() && t < dayEnd.getTime()
    }).length
    points.push({ date: dayStart.toISOString().slice(0, 10), value })
  }
  return points
}

function makeSeries(days: number, min: number, max: number, decimals = 0) {
  const today = startOfUtcDay()
  const points = []
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(today)
    date.setUTCDate(today.getUTCDate() - i)
    // Deterministic pseudo-random so charts are stable across renders.
    const seed = Math.sin(i * 12.9898) * 43758.5453
    const frac = seed - Math.floor(seed)
    const raw = min + frac * (max - min)
    const value = decimals ? Number(raw.toFixed(decimals)) : Math.round(raw)
    points.push({ date: date.toISOString().slice(0, 10), value })
  }
  return points
}

async function countRegisteredUsers(): Promise<number> {
  const { count, error } = await supabase
    .from('users')
    .select('*', { count: 'exact', head: true })
  if (error) return 0
  return count ?? 0
}

export async function getAnalytics(): Promise<Analytics> {
  const [deals, merchants, activeUsers] = await Promise.all([
    fetchAllDeals(),
    getMerchants(),
    countRegisteredUsers(),
  ])

  const totalActiveDeals = deals.length
  const dealsPublishedToday = countDealsPublishedToday(deals)
  const clickThroughRate = averageMerchantCtr(merchants)
  const totalClicks = deals.reduce((sum, d) => sum + d.clicks, 0)
  const revenueEstimate = merchants.reduce((sum, m) => sum + m.revenueEstimate, 0)

  const revenuePerMerchant = merchants
    .map((m) => ({ name: m.name, value: m.revenueEstimate }))
    .sort((a, b) => b.value - a.value)

  const topPerformingDeals = [...deals]
    .sort((a, b) => b.clicks - a.clicks)
    .slice(0, 6)
    .map((d) => ({ dealId: d.id, title: d.title, clicks: d.clicks, score: d.dealScore }))

  const categoryBreakdown = CATEGORIES.map((c) => ({
    name: c,
    value: deals.filter((d) => d.category === c).length,
  }))

  return {
    totalActiveDeals,
    dealsPublishedToday,
    clickThroughRate,
    conversionRate: 3.9,
    revenueEstimate,
    totalClicks,
    activeUsers,
    dealUploadsOverTime: dealsUploadedByDay(deals, 14),
    clickPerformance: makeSeries(14, 1800, 6400),
    conversionOverTime: makeSeries(14, 2.1, 5.4, 1),
    revenuePerMerchant,
    topPerformingDeals,
    userEngagement: makeSeries(14, 620, 1480),
    categoryBreakdown,
  }
}

export interface OverviewStats {
  totalActiveDeals: number
  dealsPublishedToday: number
  clickThroughRate: number
  revenueEstimate: number
  activeAgents: number
  totalAgents: number
}

export async function getOverviewStats(): Promise<OverviewStats> {
  const [deals, merchants, agents] = await Promise.all([
    fetchAllDeals(),
    getMerchants(),
    getAgents(),
  ])
  return {
    totalActiveDeals: deals.length,
    dealsPublishedToday: countDealsPublishedToday(deals),
    clickThroughRate: averageMerchantCtr(merchants),
    revenueEstimate: merchants.reduce((sum, m) => sum + m.revenueEstimate, 0),
    activeAgents: agents.filter((a) => a.status === 'active').length,
    totalAgents: agents.length,
  }
}

// --- Mutations (admin console + profile) -----------------------------------

export interface NewDealInput {
  title: string
  category: Category
  category_id?: string | null
  subcategory_id?: string | null
  rating?: number
  review_count?: number
  stock_status?: string
  brand?: string | null
  merchantId: string
  originalPrice: number
  salePrice: number
  dealScore: number
  imageUrl?: string
  description?: string
  images?: string[]
  /** When omitted or empty, createDeal uses the merchant's affiliate_link. */
  affiliateUrl?: string
}

export async function createDeal(input: NewDealInput): Promise<Deal> {
  const discount =
    input.originalPrice > 0
      ? Math.round(((input.originalPrice - input.salePrice) / input.originalPrice) * 100)
      : 0

  let affiliateUrl = input.affiliateUrl?.trim() || null
  if (!affiliateUrl) {
    const merchantRes = await supabase
      .from('merchants')
      .select('affiliate_link')
      .eq('id', input.merchantId)
      .maybeSingle()
    if (merchantRes.error) throw new Error(merchantRes.error.message)
    affiliateUrl = (merchantRes.data as { affiliate_link?: string | null } | null)?.affiliate_link?.trim() || null
  }

  const productRes = await supabase
    .from('products')
    .insert({
      merchant_id: input.merchantId,
      title: input.title || 'Untitled deal',
      description: input.description || 'Manually created deal.',
      image_url: input.imageUrl?.trim()
        ? input.imageUrl.trim()
        : `https://picsum.photos/seed/${Date.now()}/800/600`,
      category: input.category,
      category_id: input.category_id || null,
      subcategory_id: input.subcategory_id || null,
      rating: input.rating ?? 0,
      review_count: input.review_count ?? 0,
      stock_status: input.stock_status ?? 'in_stock',
      brand: input.brand || null,
    })
    .select('id')
    .single()
  const product = unwrap(productRes.data, productRes.error) as { id: string }

  // Upload multiple images if provided
  if (input.images && input.images.length > 0) {
    try {
      await supabase.functions.invoke('import-deal', {
        body: {
          action: 'download-images',
          productId: product.id,
          images: input.images,
        },
      })
      // Update image_url to point to the downloaded primary image
      const { data: imgData } = await supabase
        .from('product_images')
        .select('storage_path')
        .eq('product_id', product.id)
        .eq('is_primary', true)
        .maybeSingle()
      if (imgData?.storage_path) {
        const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
        const storageUrl = `${supabaseUrl}/storage/v1/object/public/product-images/${imgData.storage_path}`
        await supabase
          .from('products')
          .update({ image_url: storageUrl })
          .eq('id', product.id)
      }
    } catch (err) {
      console.error('Failed to download images:', err)
    }
  }

  const { data, error } = await supabase
    .from('deals')
    .insert({
      product_id: product.id,
      original_price: input.originalPrice,
      sale_price: input.salePrice,
      discount_percentage: discount,
      deal_score: input.dealScore,
      deal_status: 'active',
      ai_explanation: 'Added by an operator from the console.',
      pros: [],
      cons: [],
      featured: false,
      trending: false,
      clicks: 0,
      expires_at: new Date(Date.now() + 14 * 86400000).toISOString(),
      affiliate_url: affiliateUrl,
    })
    .select(DEAL_SELECT)
    .single()

  return mapDeal(unwrap(data, error) as unknown as DealRow)
}

export interface NewImportLogInput {
  product_id?: string | null
  source_url: string
  platform: string
  extraction_method: string
  ai_used: boolean
  status: string
  error_message?: string | null
}

export async function createImportLog(input: NewImportLogInput): Promise<void> {
  const { error } = await supabase.from('product_import_logs').insert({
    product_id: input.product_id || null,
    source_url: input.source_url,
    platform: input.platform,
    extraction_method: input.extraction_method,
    ai_used: input.ai_used,
    status: input.status,
    error_message: input.error_message || null,
  })
  if (error) {
    console.error('Failed to insert import log:', error.message)
  }
}

export async function setDealFeatured(id: string, featured: boolean): Promise<void> {
  const { error } = await supabase
    .from('deals')
    .update({ featured, updated_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function deleteDeal(id: string): Promise<void> {
  const { data: row, error: fetchError } = await supabase
    .from('deals')
    .select('product_id')
    .eq('id', id)
    .maybeSingle()
  if (fetchError) throw new Error(fetchError.message)

  const { error } = await supabase.from('deals').delete().eq('id', id)
  if (error) throw new Error(error.message)

  const productId = (row as { product_id?: string } | null)?.product_id
  if (productId) {
    const { error: productError } = await supabase.from('products').delete().eq('id', productId)
    if (productError) throw new Error(productError.message)
  }
}

export interface NewMerchantInput {
  name: string
  category: Category
  affiliateUrl: string
  affiliateId: string
}

export async function createMerchant(input: NewMerchantInput): Promise<Merchant> {
  const { data, error } = await supabase
    .from('merchants')
    .insert({
      name: input.name || 'New merchant',
      logo_url: `https://picsum.photos/seed/${Date.now()}/200/200`,
      category: input.category,
      affiliate_link: input.affiliateUrl || 'https://example.com',
      website_url: input.affiliateUrl || 'https://example.com',
      affiliate_id: input.affiliateId,
      rating: 4.0,
      verified: false,
      is_active: true,
      joined_at: new Date().toISOString(),
    })
    .select(
      'id, name, logo_url, category, affiliate_link, affiliate_id, rating, total_deals, active_deals, revenue_estimate, click_through_rate, verified, joined_at',
    )
    .single()
  return mapMerchant(unwrap(data, error) as unknown as MerchantRow)
}

export async function deleteMerchant(id: string): Promise<void> {
  const { error } = await supabase.from('merchants').delete().eq('id', id)
  if (error) {
    const message =
      error.code === '23503'
        ? 'Cannot delete this merchant while products still reference it. Remove or reassign those products first.'
        : error.message
    throw new Error(message)
  }
}

export async function sendCampaign(id: string): Promise<void> {
  const { error } = await supabase
    .from('notification_campaigns')
    .update({ status: 'sent', scheduled_for: new Date().toISOString() })
    .eq('id', id)
  if (error) throw new Error(error.message)
}

export async function appendAgentLog(
  agentId: string,
  level: LogLevel,
  message: string,
): Promise<AgentLog> {
  const { data, error } = await supabase
    .from('agent_logs')
    .insert({ agent_id: agentId, log_level: level, message })
    .select('id, agent_id, created_at, log_level, message')
    .single()
  return mapAgentLog(unwrap(data, error) as unknown as AgentLogRow)
}

export async function markAgentRun(agentId: string, processedDelta: number): Promise<void> {
  const { data } = await supabase
    .from('ai_agents')
    .select('processed_count')
    .eq('id', agentId)
    .maybeSingle()
  const current = (data as { processed_count: number } | null)?.processed_count ?? 0
  const { error } = await supabase
    .from('ai_agents')
    .update({
      status: 'active',
      last_run: new Date().toISOString(),
      processed_count: current + processedDelta,
    })
    .eq('id', agentId)
  if (error) throw new Error(error.message)
}

export interface ProfilePreferencesInput {
  favoriteCategories: Category[]
  notifications: User['notifications']
}

export async function updateUserPreferences(
  userId: string,
  input: ProfilePreferencesInput,
): Promise<void> {
  const { error } = await supabase
    .from('user_preferences')
    .update({
      favorite_categories: input.favoriteCategories,
      email_notifications: input.notifications.emailDigest,
      deal_alerts: input.notifications.priceDrops,
      weekly_roundup: input.notifications.weeklyRoundup,
      push_notifications: input.notifications.pushAlerts,
    })
    .eq('user_id', userId)
  if (error) throw new Error(error.message)
}

export interface OnboardingInput {
  favoriteCategories: Category[]
  emailAlerts: boolean
  dealNotifications: boolean
  weeklyDigest: boolean
}

export async function completeOnboarding(
  userId: string,
  input: OnboardingInput,
): Promise<void> {
  const prefsRes = await supabase
    .from('user_preferences')
    .update({
      favorite_categories: input.favoriteCategories,
      email_notifications: input.emailAlerts,
      deal_alerts: input.dealNotifications,
      weekly_roundup: input.weeklyDigest,
    })
    .eq('user_id', userId)
  if (prefsRes.error) throw new Error(prefsRes.error.message)

  const userRes = await supabase
    .from('users')
    .update({ onboarding_completed: true, updated_at: new Date().toISOString() })
    .eq('id', userId)
  if (userRes.error) throw new Error(userRes.error.message)
}

export interface UserProfileInput {
  fullName: string
  avatarUrl: string | null
}

export async function updateUserProfile(
  userId: string,
  input: UserProfileInput,
): Promise<void> {
  const { error } = await supabase
    .from('users')
    .update({
      full_name: input.fullName,
      avatar_url: input.avatarUrl || null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', userId)
  if (error) throw new Error(error.message)
}

// --- Pipeline: deal sources, agent runs, manual trigger -------------------
//
// These power the admin "Integrations / Sources" page and the AI Agents page.
// Access to deal_sources / agent_runs is RLS-restricted to admins; the daily
// pipeline itself runs in Supabase Edge Functions (see supabase/functions/).

export type DealSourceType = 'simulated' | 'amazon_paapi' | 'walmart_io' | 'custom_api'

export interface DealSource {
  id: string
  name: string
  slug: string
  sourceType: DealSourceType
  enabled: boolean
  config: Record<string, unknown>
  credentials: Record<string, unknown>
  scheduleCron: string | null
  priority: number
  lastRunAt: string | null
  lastStatus: string | null
  createdAt: string
  updatedAt: string
}

interface DealSourceRow {
  id: string
  name: string
  slug: string
  source_type: string
  enabled: boolean
  config: Record<string, unknown> | null
  credentials: Record<string, unknown> | null
  schedule_cron: string | null
  priority: number
  last_run_at: string | null
  last_status: string | null
  created_at: string
  updated_at: string
}

const DEAL_SOURCE_SELECT =
  'id, name, slug, source_type, enabled, config, credentials, schedule_cron, priority, last_run_at, last_status, created_at, updated_at'

function mapDealSource(r: DealSourceRow): DealSource {
  return {
    id: r.id,
    name: r.name,
    slug: r.slug,
    sourceType: r.source_type as DealSourceType,
    enabled: r.enabled,
    config: r.config ?? {},
    credentials: r.credentials ?? {},
    scheduleCron: r.schedule_cron,
    priority: r.priority,
    lastRunAt: r.last_run_at,
    lastStatus: r.last_status,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }
}

export async function getDealSources(): Promise<DealSource[]> {
  const { data, error } = await supabase
    .from('deal_sources')
    .select(DEAL_SOURCE_SELECT)
    .order('priority', { ascending: true })
  const rows = unwrap(data, error) as unknown as DealSourceRow[]
  return rows.map(mapDealSource)
}

export interface NewDealSourceInput {
  name: string
  slug: string
  sourceType: DealSourceType
  enabled?: boolean
  config?: Record<string, unknown>
  credentials?: Record<string, unknown>
  scheduleCron?: string | null
  priority?: number
}

export async function createDealSource(input: NewDealSourceInput): Promise<DealSource> {
  const { data, error } = await supabase
    .from('deal_sources')
    .insert({
      name: input.name,
      slug: input.slug,
      source_type: input.sourceType,
      enabled: input.enabled ?? true,
      config: input.config ?? {},
      credentials: input.credentials ?? {},
      schedule_cron: input.scheduleCron ?? null,
      priority: input.priority ?? 100,
    })
    .select(DEAL_SOURCE_SELECT)
    .single()
  return mapDealSource(unwrap(data, error) as unknown as DealSourceRow)
}

export interface UpdateDealSourceInput {
  name?: string
  slug?: string
  sourceType?: DealSourceType
  enabled?: boolean
  config?: Record<string, unknown>
  credentials?: Record<string, unknown>
  scheduleCron?: string | null
  priority?: number
}

export async function updateDealSource(
  id: string,
  input: UpdateDealSourceInput,
): Promise<DealSource> {
  const patch: Record<string, unknown> = {}
  if (input.name !== undefined) patch.name = input.name
  if (input.slug !== undefined) patch.slug = input.slug
  if (input.sourceType !== undefined) patch.source_type = input.sourceType
  if (input.enabled !== undefined) patch.enabled = input.enabled
  if (input.config !== undefined) patch.config = input.config
  if (input.credentials !== undefined) patch.credentials = input.credentials
  if (input.scheduleCron !== undefined) patch.schedule_cron = input.scheduleCron
  if (input.priority !== undefined) patch.priority = input.priority

  const { data, error } = await supabase
    .from('deal_sources')
    .update(patch)
    .eq('id', id)
    .select(DEAL_SOURCE_SELECT)
    .single()
  return mapDealSource(unwrap(data, error) as unknown as DealSourceRow)
}

export async function deleteDealSource(id: string): Promise<void> {
  const { error } = await supabase.from('deal_sources').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

export type AgentRunStage = 'pipeline' | 'scrape' | 'analyze' | 'sync'
export type AgentRunStatus = 'running' | 'success' | 'failed' | 'skipped'

export interface AgentRun {
  id: string
  pipelineRunId: string
  agentId: string | null
  stage: AgentRunStage
  status: AgentRunStatus
  startedAt: string
  finishedAt: string | null
  durationMs: number | null
  itemsIn: number
  itemsOut: number
  itemsFailed: number
  error: string | null
  metadata: Record<string, unknown>
}

interface AgentRunRow {
  id: string
  pipeline_run_id: string
  agent_id: string | null
  stage: string
  status: string
  started_at: string
  finished_at: string | null
  duration_ms: number | null
  items_in: number
  items_out: number
  items_failed: number
  error: string | null
  metadata: Record<string, unknown> | null
}

const AGENT_RUN_SELECT =
  'id, pipeline_run_id, agent_id, stage, status, started_at, finished_at, duration_ms, items_in, items_out, items_failed, error, metadata'

function mapAgentRun(r: AgentRunRow): AgentRun {
  return {
    id: r.id,
    pipelineRunId: r.pipeline_run_id,
    agentId: r.agent_id,
    stage: r.stage as AgentRunStage,
    status: r.status as AgentRunStatus,
    startedAt: r.started_at,
    finishedAt: r.finished_at,
    durationMs: r.duration_ms,
    itemsIn: r.items_in,
    itemsOut: r.items_out,
    itemsFailed: r.items_failed,
    error: r.error,
    metadata: r.metadata ?? {},
  }
}

export async function getAgentRuns(limit = 20): Promise<AgentRun[]> {
  const { data, error } = await supabase
    .from('agent_runs')
    .select(AGENT_RUN_SELECT)
    .order('started_at', { ascending: false })
    .limit(limit)
  const rows = unwrap(data, error) as unknown as AgentRunRow[]
  return rows.map(mapAgentRun)
}

export async function getPipelineRun(pipelineRunId: string): Promise<AgentRun[]> {
  const { data, error } = await supabase
    .from('agent_runs')
    .select(AGENT_RUN_SELECT)
    .eq('pipeline_run_id', pipelineRunId)
    .order('started_at', { ascending: true })
  const rows = unwrap(data, error) as unknown as AgentRunRow[]
  return rows.map(mapAgentRun)
}

export interface TriggerPipelineResult {
  pipelineRunId: string
  status: AgentRunStatus
  scraped: number
  analyzed: number
  synced: { merchantsCreated: number; productsUpserted: number; dealsUpserted: number }
  message: string
}

// Invokes the `run-pipeline` edge function (admin-only). The user's JWT is sent
// automatically by supabase-js; the function authorizes admins and runs the same
// orchestrator logic as the daily cron job, returning the pipeline run id.
export async function triggerPipeline(): Promise<TriggerPipelineResult> {
  const { data, error } = await supabase.functions.invoke('run-pipeline', { body: {} })
  if (error) throw new Error(error.message)
  return data as TriggerPipelineResult
}

// --- Category System --------------------------------------------------------

interface DbCategoryRow {
  id: string
  name: string
  slug: string
  description: string | null
  icon: string | null
  image_url: string | null
  parent_id: string | null
  sort_order: number
  is_active: boolean
}

export async function getCategories(all = false): Promise<CategoryNode[]> {
  let query = supabase.from('categories').select('*')
  if (!all) {
    query = query.eq('is_active', true)
  }
  const { data, error } = await query.order('sort_order', { ascending: true })
  const rows = (unwrap(data, error) || []) as unknown as DbCategoryRow[]

  const list: CategoryNode[] = rows.map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    icon: r.icon,
    imageUrl: r.image_url,
    parentId: r.parent_id,
    sortOrder: r.sort_order,
    isActive: r.is_active,
    children: [],
  }))

  const map = new Map<string, CategoryNode>()
  const roots: CategoryNode[] = []

  for (const cat of list) {
    map.set(cat.id, cat)
  }

  for (const cat of list) {
    if (cat.parentId && map.has(cat.parentId)) {
      map.get(cat.parentId)!.children!.push(cat)
    } else {
      roots.push(cat)
    }
  }

  return roots
}

export async function getCategoryBySlug(slug: string): Promise<CategoryNode | undefined> {
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('slug', slug)
    .maybeSingle()
  if (error) throw new Error(error.message)
  if (!data) return undefined
  const d = data as DbCategoryRow
  return {
    id: d.id,
    name: d.name,
    slug: d.slug,
    description: d.description,
    icon: d.icon,
    imageUrl: d.image_url,
    parentId: d.parent_id,
    sortOrder: d.sort_order,
    isActive: d.is_active,
  }
}

export async function createCategory(cat: Partial<CategoryNode>): Promise<CategoryNode> {
  const { data, error } = await supabase
    .from('categories')
    .insert({
      name: cat.name,
      slug: cat.slug,
      description: cat.description ?? null,
      icon: cat.icon ?? null,
      image_url: cat.imageUrl ?? null,
      parent_id: cat.parentId ?? null,
      sort_order: cat.sortOrder ?? 0,
      is_active: cat.isActive ?? true,
    })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  const d = data as DbCategoryRow
  return {
    id: d.id,
    name: d.name,
    slug: d.slug,
    description: d.description,
    icon: d.icon,
    imageUrl: d.image_url,
    parentId: d.parent_id,
    sortOrder: d.sort_order,
    isActive: d.is_active,
  }
}

export async function updateCategory(id: string, cat: Partial<CategoryNode>): Promise<CategoryNode> {
  const patch: Record<string, unknown> = {}
  if (cat.name !== undefined) patch.name = cat.name
  if (cat.slug !== undefined) patch.slug = cat.slug
  if (cat.description !== undefined) patch.description = cat.description
  if (cat.icon !== undefined) patch.icon = cat.icon
  if (cat.imageUrl !== undefined) patch.image_url = cat.imageUrl
  if (cat.parentId !== undefined) patch.parent_id = cat.parentId
  if (cat.sortOrder !== undefined) patch.sort_order = cat.sortOrder
  if (cat.isActive !== undefined) patch.is_active = cat.isActive

  const { data, error } = await supabase
    .from('categories')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  const d = data as DbCategoryRow
  return {
    id: d.id,
    name: d.name,
    slug: d.slug,
    description: d.description,
    icon: d.icon,
    imageUrl: d.image_url,
    parentId: d.parent_id,
    sortOrder: d.sort_order,
    isActive: d.is_active,
  }
}

export async function deleteCategory(id: string): Promise<void> {
  const { error } = await supabase.from('categories').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

// --- Deal updates & Product CRUD --------------------------------------------

export interface UpdateDealInput {
  title?: string
  description?: string
  productImage?: string
  category?: Category
  category_id?: string | null
  subcategory_id?: string | null
  rating?: number
  review_count?: number
  stock_status?: string
  brand?: string | null
  merchantId?: string
  originalPrice?: number
  salePrice?: number
  dealScore?: number
  affiliateUrl?: string
  expiresAt?: string
  featured?: boolean
  trending?: boolean
}

export async function updateDeal(id: string, input: UpdateDealInput): Promise<Deal> {
  const { data: dealRow, error: fetchErr } = await supabase
    .from('deals')
    .select('product_id')
    .eq('id', id)
    .maybeSingle()
  if (fetchErr) throw new Error(fetchErr.message)
  if (!dealRow) throw new Error('Deal not found')

  const productId = (dealRow as { product_id: string }).product_id

  const productPatch: Record<string, unknown> = {}
  if (input.title !== undefined) productPatch.title = input.title
  if (input.description !== undefined) productPatch.description = input.description
  if (input.productImage !== undefined) productPatch.image_url = input.productImage
  if (input.category !== undefined) productPatch.category = input.category
  if (input.category_id !== undefined) productPatch.category_id = input.category_id
  if (input.subcategory_id !== undefined) productPatch.subcategory_id = input.subcategory_id
  if (input.rating !== undefined) productPatch.rating = input.rating
  if (input.review_count !== undefined) productPatch.review_count = input.review_count
  if (input.stock_status !== undefined) productPatch.stock_status = input.stock_status
  if (input.brand !== undefined) productPatch.brand = input.brand
  if (input.merchantId !== undefined) productPatch.merchant_id = input.merchantId

  if (Object.keys(productPatch).length > 0) {
    const { error: pErr } = await supabase
      .from('products')
      .update(productPatch)
      .eq('id', productId)
    if (pErr) throw new Error(pErr.message)
  }

  const dealPatch: Record<string, unknown> = {}
  if (input.originalPrice !== undefined) dealPatch.original_price = input.originalPrice
  if (input.salePrice !== undefined) dealPatch.sale_price = input.salePrice
  if (input.originalPrice !== undefined || input.salePrice !== undefined) {
    const orig = input.originalPrice ?? 0
    const sale = input.salePrice ?? 0
    dealPatch.discount_percentage = orig > 0 ? Math.round(((orig - sale) / orig) * 100) : 0
  }
  if (input.dealScore !== undefined) dealPatch.deal_score = input.dealScore
  if (input.affiliateUrl !== undefined) dealPatch.affiliate_url = input.affiliateUrl
  if (input.expiresAt !== undefined) dealPatch.expires_at = input.expiresAt
  if (input.featured !== undefined) dealPatch.featured = input.featured
  if (input.trending !== undefined) dealPatch.trending = input.trending

  const { data: updatedDeal, error: dErr } = await supabase
    .from('deals')
    .update(dealPatch)
    .eq('id', id)
    .select(DEAL_SELECT)
    .single()
  if (dErr) throw new Error(dErr.message)

  return mapDeal(updatedDeal as unknown as DealRow)
}

export interface NewProductInput {
  title: string
  merchantId: string
  description?: string | null
  imageUrl?: string | null
  category: Category
  category_id?: string | null
  subcategory_id?: string | null
  brand?: string | null
  rating?: number
  review_count?: number
  stock_status?: string
}

export async function createProduct(input: NewProductInput) {
  const { data, error } = await supabase
    .from('products')
    .insert({
      merchant_id: input.merchantId,
      title: input.title,
      description: input.description ?? null,
      image_url: input.imageUrl ?? null,
      category: input.category,
      category_id: input.category_id ?? null,
      subcategory_id: input.subcategory_id ?? null,
      brand: input.brand ?? null,
      rating: input.rating ?? 0,
      review_count: input.review_count ?? 0,
      stock_status: input.stock_status ?? 'in_stock',
    })
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function updateProduct(id: string, input: Partial<NewProductInput>) {
  const patch: Record<string, unknown> = {}
  if (input.title !== undefined) patch.title = input.title
  if (input.merchantId !== undefined) patch.merchant_id = input.merchantId
  if (input.description !== undefined) patch.description = input.description
  if (input.imageUrl !== undefined) patch.image_url = input.imageUrl
  if (input.category !== undefined) patch.category = input.category
  if (input.category_id !== undefined) patch.category_id = input.category_id
  if (input.subcategory_id !== undefined) patch.subcategory_id = input.subcategory_id
  if (input.brand !== undefined) patch.brand = input.brand
  if (input.rating !== undefined) patch.rating = input.rating
  if (input.review_count !== undefined) patch.review_count = input.review_count
  if (input.stock_status !== undefined) patch.stock_status = input.stock_status

  const { data, error } = await supabase
    .from('products')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single()
  if (error) throw new Error(error.message)
  return data
}

export async function deleteProduct(id: string): Promise<void> {
  const { error } = await supabase.from('products').delete().eq('id', id)
  if (error) throw new Error(error.message)
}

// --- Watchlist and Price History --------------------------------------------

export async function saveDeal(userId: string, dealId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_deals')
    .insert({ user_id: userId, deal_id: dealId })
  if (error) throw new Error(error.message)
}

export async function unsaveDeal(userId: string, dealId: string): Promise<void> {
  const { error } = await supabase
    .from('saved_deals')
    .delete()
    .eq('user_id', userId)
    .eq('deal_id', dealId)
  if (error) throw new Error(error.message)
}

export interface PricePoint {
  date: string
  price: number
}

export async function getPriceHistory(dealId: string): Promise<PricePoint[]> {
  const deal = await getDealById(dealId)
  if (!deal) return []
  const basePrice = deal.originalPrice
  const salePrice = deal.salePrice

  // Generate 5 realistic historical step prices over the last 30 days
  const steps = [
    { daysAgo: 30, price: basePrice },
    { daysAgo: 20, price: basePrice * 0.95 },
    { daysAgo: 15, price: basePrice },
    { daysAgo: 7, price: salePrice * 1.15 },
    { daysAgo: 0, price: salePrice }
  ]

  return steps.map((s) => {
    const d = new Date()
    d.setDate(d.getDate() - s.daysAgo)
    return {
      date: d.toISOString().slice(0, 10),
      price: Math.round(s.price),
    }
  })
}

export interface ImportDealResult {
  status: 'success'
  deal?: Deal
  parsed?: {
    title: string
    brand: string
    merchantName: string
    description: string
    category_id: string
    subcategory_id: string
    category_name: string
    imageUrl: string
    rating: number
    review_count: number
    stock_status: string
    originalPrice?: number
    salePrice?: number
    sourceUrl?: string
  }
}

export async function importRawDeal(rawText: string, dryRun?: boolean): Promise<ImportDealResult> {
  const { data, error } = await supabase.functions.invoke('import-deal', {
    body: { rawText, dryRun },
  })

  if (error) {
    const msg = error.message ?? String(error)
    // Supabase client wraps network / CORS failures in a generic message.
    if (msg.includes('Failed to send') || msg.includes('FetchError') || msg.includes('TypeError')) {
      throw new Error(
        'Could not reach the import-deal Edge Function. It may not be deployed or CORS is blocking the request. Check the Supabase dashboard → Edge Functions.',
      )
    }
    throw new Error(msg)
  }

  // The function may return an error payload in the body (status 4xx/5xx).
  if (data?.error) {
    throw new Error(data.error)
  }

  return data as ImportDealResult
}


