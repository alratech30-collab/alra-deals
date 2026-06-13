// Walmart IO (Affiliate / Marketplace) connector — STUB.
//
// Reads credentials from deal_sources.credentials (consumer_id, private_key,
// key_version). Throws a clear "not configured" error until keys are added via
// the admin dashboard.

import type { DealSourceConnector, DealSourceRow, RawDeal } from '../types.ts'

export const walmartConnector: DealSourceConnector = {
  slug: 'walmart_io',
  // deno-lint-ignore require-await
  async fetchDeals(_config, credentials, source: DealSourceRow): Promise<RawDeal[]> {
    const consumerId = credentials?.consumer_id as string | undefined
    const privateKey = credentials?.private_key as string | undefined
    if (!consumerId || !privateKey) {
      throw new Error(
        `Walmart IO source "${source.name}" is not configured: set consumer_id and private_key in the source credentials.`,
      )
    }
    // Real implementation would sign requests with the Walmart IO auth headers
    // and map /taxonomy + /items responses to RawDeal[]. Not enabled until keys exist.
    throw new Error('Walmart IO connector is scaffolded but not yet implemented.')
  },
}
