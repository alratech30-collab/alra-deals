// Connector registry keyed by deal_sources.source_type.

import type { DealSourceConnector } from '../types.ts'
import { simulatedConnector } from './simulated.ts'
import { amazonConnector } from './amazon.ts'
import { walmartConnector } from './walmart.ts'
import { customApiConnector } from './customApi.ts'

const registry: Record<string, DealSourceConnector> = {
  simulated: simulatedConnector,
  amazon_paapi: amazonConnector,
  walmart_io: walmartConnector,
  custom_api: customApiConnector,
}

export function getConnector(sourceType: string): DealSourceConnector {
  const connector = registry[sourceType]
  if (!connector) {
    throw new Error(`No connector registered for source_type "${sourceType}"`)
  }
  return connector
}
