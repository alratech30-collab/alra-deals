/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useState, type ReactNode } from 'react'
import type { Deal } from '@/types'

interface ComparisonContextValue {
  selectedIds: string[]
  selectedDeals: Deal[]
  addToCompare: (deal: Deal) => void
  removeFromCompare: (dealId: string) => void
  clearCompare: () => void
  isComparing: (dealId: string) => boolean
}

const ComparisonContext = createContext<ComparisonContextValue | undefined>(undefined)

export function ComparisonProvider({ children }: { children: ReactNode }) {
  const [selectedDeals, setSelectedDeals] = useState<Deal[]>([])
  
  const selectedIds = selectedDeals.map((d) => d.id)

  const isComparing = (dealId: string) => selectedIds.includes(dealId)

  const addToCompare = (deal: Deal) => {
    if (selectedDeals.length >= 4) {
      alert('You can compare a maximum of 4 deals side-by-side.')
      return
    }
    if (!isComparing(deal.id)) {
      setSelectedDeals((prev) => [...prev, deal])
    }
  }

  const removeFromCompare = (dealId: string) => {
    setSelectedDeals((prev) => prev.filter((d) => d.id !== dealId))
  }

  const clearCompare = () => {
    setSelectedDeals([])
  }

  return (
    <ComparisonContext.Provider
      value={{
        selectedIds,
        selectedDeals,
        addToCompare,
        removeFromCompare,
        clearCompare,
        isComparing,
      }}
    >
      {children}
    </ComparisonContext.Provider>
  )
}

export function useComparison() {
  const ctx = useContext(ComparisonContext)
  if (!ctx) throw new Error('useComparison must be used within a ComparisonProvider')
  return ctx
}
