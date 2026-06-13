/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from './AuthContext'
import { supabase } from '@/lib/supabase'
import { saveDeal as apiSaveDeal, unsaveDeal as apiUnsaveDeal } from '@/lib/api'

interface WatchlistContextValue {
  savedIds: string[]
  toggleSave: (dealId: string) => Promise<void>
  isSaved: (dealId: string) => boolean
  loading: boolean
}

const WatchlistContext = createContext<WatchlistContextValue | undefined>(undefined)

export function WatchlistProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const [savedIds, setSavedIds] = useState<string[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    let active = true
    if (!user) {
      Promise.resolve().then(() => {
        if (active) setSavedIds([])
      })
      return
    }
    Promise.resolve().then(() => {
      if (active) setLoading(true)
    })
    supabase
      .from('saved_deals')
      .select('deal_id')
      .eq('user_id', user.id)
      .then(({ data, error }) => {
        if (!active) return
        if (!error && data) {
          setSavedIds(data.map((row) => row.deal_id))
        }
        setLoading(false)
      })
    return () => {
      active = false
    }
  }, [user])

  const isSaved = (dealId: string) => savedIds.includes(dealId)

  const toggleSave = async (dealId: string) => {
    if (!user) return
    // Optimistic Update
    const originallySaved = isSaved(dealId)
    setSavedIds((prev) =>
      originallySaved ? prev.filter((id) => id !== dealId) : [...prev, dealId]
    )

    try {
      if (originallySaved) {
        await apiUnsaveDeal(user.id, dealId)
      } else {
        await apiSaveDeal(user.id, dealId)
      }
    } catch (err) {
      // Revert on failure
      setSavedIds((prev) =>
        originallySaved ? [...prev, dealId] : prev.filter((id) => id !== dealId)
      )
      console.error('Watchlist mutation failed:', err)
    }
  }

  return (
    <WatchlistContext.Provider value={{ savedIds, toggleSave, isSaved, loading }}>
      {children}
    </WatchlistContext.Provider>
  )
}

export function useWatchlist() {
  const ctx = useContext(WatchlistContext)
  if (!ctx) throw new Error('useWatchlist must be used within a WatchlistProvider')
  return ctx
}
