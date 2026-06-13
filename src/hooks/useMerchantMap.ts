import { useMemo } from 'react'
import { getMerchants } from '@/lib/api'
import { useAsync } from './useAsync'

/** Returns a map of merchantId to merchant name for labelling deal cards. */
export function useMerchantMap(): Record<string, string> {
  const { data } = useAsync(getMerchants, [])
  return useMemo(() => {
    const map: Record<string, string> = {}
    for (const m of data ?? []) map[m.id] = m.name
    return map
  }, [data])
}
