// Amazon Product Advertising API (PA-API 5.0) connector — STUB.
//
// Reads credentials from deal_sources.credentials (access_key, secret_key,
// partner_tag, region/marketplace). Until those are configured via the admin
// dashboard it throws a clear, actionable error so the orchestrator records a
// real failure instead of silently producing nothing.

import type { DealSourceConnector, DealSourceRow, RawDeal } from '../types.ts'

export const amazonConnector: DealSourceConnector = {
  slug: 'amazon_paapi',
  // deno-lint-ignore require-await
  async fetchDeals(_config, credentials, source: DealSourceRow): Promise<RawDeal[]> {
    const accessKey = credentials?.access_key as string | undefined
    const secretKey = credentials?.secret_key as string | undefined
    const partnerTag = credentials?.partner_tag as string | undefined
    if (!accessKey || !secretKey || !partnerTag) {
      throw new Error(
        `Amazon PA-API source "${source.name}" is not configured: set access_key, secret_key and partner_tag in the source credentials.`,
      )
    }
    // Real implementation would sign a SearchItems/GetItems request against
    // PA-API 5.0 and map the response to RawDeal[]. Not enabled until keys exist.
    throw new Error('Amazon PA-API connector is scaffolded but not yet implemented.')
  },
}
