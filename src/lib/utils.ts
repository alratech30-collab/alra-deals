import { clsx, type ClassValue } from 'clsx'

/** Merge conditional class names. */
export function cn(...inputs: ClassValue[]): string {
  return clsx(inputs)
}

const currency = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const currencyCents = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

export function formatPrice(value: number, showCents = false): string {
  return showCents ? currencyCents.format(value) : currency.format(value)
}

export function formatCompact(value: number): string {
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('en-US').format(value)
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const minutes = Math.round(diff / 60000)
  if (minutes < 1) return 'just now'
  if (minutes < 60) return `${minutes}m ago`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `${hours}h ago`
  const days = Math.round(hours / 24)
  return `${days}d ago`
}

export function savingsAmount(original: number, sale: number): number {
  return Math.max(0, original - sale)
}

/**
 * Derive the discount percentage from actual prices.
 * Returns a whole-number percentage (0–100). Always returns 0 when
 * originalPrice is zero or sale >= original to avoid nonsensical values.
 */
export function discountPercent(original: number, sale: number): number {
  if (original <= 0 || sale >= original) return 0
  return Math.round(((original - sale) / original) * 100)
}
