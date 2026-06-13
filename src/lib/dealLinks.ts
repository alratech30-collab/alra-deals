import type { Deal, Merchant } from '@/types'

/** Purchase URL priority: deal affiliate_url, then merchant affiliate_link. */
export function resolveDealBuyUrl(
  deal: Pick<Deal, 'affiliateUrl'>,
  merchant?: Pick<Merchant, 'affiliateUrl'> | null,
): string {
  const dealUrl = deal.affiliateUrl?.trim()
  if (dealUrl) return dealUrl
  return merchant?.affiliateUrl?.trim() ?? ''
}
