import { useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabase'

/**
 * Subscribe to Postgres changes on a public table and run a callback whenever a
 * row is inserted / updated / deleted. The callback is held in a ref so the
 * subscription is not torn down on every render. Tables must be in the
 * `supabase_realtime` publication (deals, agent_logs, agent_runs are).
 */
export function useRealtime(table: string, onChange: () => void, enabled = true): void {
  const cb = useRef(onChange)
  useEffect(() => {
    cb.current = onChange
  }, [onChange])

  useEffect(() => {
    if (!enabled) return
    const channel = supabase
      .channel(`rt-${table}-${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table },
        () => cb.current(),
      )
      .subscribe()

    return () => {
      void supabase.removeChannel(channel)
    }
  }, [table, enabled])
}
