// Core domain types for Alra Deals. The data layer in src/lib/api.ts returns
// these shapes today from local mock JSON and is structured so a real backend
// (e.g. FastAPI) can drop in behind the same async contract later.

export type Category = string

export interface CategoryNode {
  id: string
  name: string
  slug: string
  description: string | null
  icon: string | null
  imageUrl: string | null
  parentId: string | null
  sortOrder: number
  isActive: boolean
  productCount?: number
  children?: CategoryNode[]
}

export interface Deal {
  id: string
  title: string
  productImage: string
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
  discountPercent: number
  dealScore: number
  expiresAt: string
  description: string
  aiExplanation: string
  pros: string[]
  cons: string[]
  featured: boolean
  trending: boolean
  clicks: number
  createdAt: string
  /** Per-deal affiliate purchase URL; falls back to merchant affiliate in UI when empty. */
  affiliateUrl: string
}

export interface Merchant {
  id: string
  name: string
  logo: string
  category: Category
  affiliateUrl: string
  affiliateId: string
  rating: number
  totalDeals: number
  activeDeals: number
  revenueEstimate: number
  clickThroughRate: number
  joinedAt: string
  verified: boolean
}

export interface SavedDealRef {
  dealId: string
  savedAt: string
}

export interface ViewedDealRef {
  dealId: string
  viewedAt: string
}

export interface User {
  id: string
  name: string
  email: string
  avatar: string
  role: 'admin' | 'member'
  joinedAt: string
  preferredCategories: Category[]
  savedDeals: SavedDealRef[]
  viewedDeals: ViewedDealRef[]
  notifications: {
    emailDigest: boolean
    priceDrops: boolean
    weeklyRoundup: boolean
    pushAlerts: boolean
  }
}

export type AgentType =
  | 'Discovery'
  | 'Analysis'
  | 'Verification'
  | 'Content'
  | 'Notification'

export type AgentStatus = 'active' | 'idle' | 'error'

export interface Agent {
  id: string
  name: string
  type: AgentType
  status: AgentStatus
  description: string
  lastRun: string
  dealsProcessed: number
  successRate: number
  avgRuntimeSeconds: number
}

export type LogLevel = 'info' | 'success' | 'warning' | 'error'

export interface AgentLog {
  id: string
  agentId: string
  timestamp: string
  level: LogLevel
  message: string
}

export interface TimeSeriesPoint {
  date: string
  value: number
}

export interface NamedMetric {
  name: string
  value: number
}

export interface Analytics {
  totalActiveDeals: number
  dealsPublishedToday: number
  clickThroughRate: number
  conversionRate: number
  revenueEstimate: number
  totalClicks: number
  activeUsers: number
  dealUploadsOverTime: TimeSeriesPoint[]
  clickPerformance: TimeSeriesPoint[]
  conversionOverTime: TimeSeriesPoint[]
  revenuePerMerchant: NamedMetric[]
  topPerformingDeals: { dealId: string; title: string; clicks: number; score: number }[]
  userEngagement: TimeSeriesPoint[]
  categoryBreakdown: NamedMetric[]
}

export interface NotificationCampaign {
  id: string
  title: string
  channel: 'email' | 'push'
  status: 'sent' | 'scheduled' | 'draft'
  audience: string
  recipients: number
  openRate: number
  scheduledFor: string
}

export interface DealQuery {
  category?: Category | 'All'
  subcategories?: string[]
  brands?: string[]
  stockStatuses?: string[]
  minPrice?: number
  maxPrice?: number
  rating?: number
  search?: string
  minDiscount?: number
  merchantId?: string
  sort?: 'score' | 'discount' | 'newest' | 'price-low' | 'price-high'
}
