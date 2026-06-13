import { useState } from 'react'
import { motion, AnimatePresence } from 'motion/react'
import { X, ArrowsLeftRight, Trash, ArrowsOutSimple } from '@phosphor-icons/react'
import { useComparison } from '@/context/ComparisonContext'
import { Bezel, Button } from '@/components/ui'
import { formatPrice } from '@/lib/utils'
import { ComparisonModal } from './ComparisonModal'

export function ComparisonBar() {
  const { selectedDeals, removeFromCompare, clearCompare } = useComparison()
  const [modalOpen, setModalOpen] = useState(false)

  if (selectedDeals.length === 0) return null

  return (
    <>
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0, y: 50, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 50, scale: 0.95 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="fixed bottom-6 inset-x-4 max-w-4xl mx-auto z-50"
        >
          <Bezel
            className="shadow-2xl border border-hairline/80 bg-surface/85 backdrop-blur-lg rounded-2xl"
            coreClassName="flex flex-col md:flex-row items-center justify-between gap-4 p-4"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/10 text-accent-deep dark:text-accent">
                <ArrowsLeftRight weight="bold" className="h-5 w-5" />
              </span>
              <div className="flex flex-col">
                <h4 className="text-sm font-bold text-fg flex items-center gap-1.5">
                  Compare Deals
                  <span className="nums rounded-full bg-accent/20 px-2 py-0.5 text-xs text-accent-deep dark:text-accent font-semibold">
                    {selectedDeals.length} / 4
                  </span>
                </h4>
                <p className="text-xs text-fg-subtle hidden sm:block">
                  Select up to 4 deals to compare side-by-side.
                </p>
              </div>
            </div>

            {/* Thumbnail items */}
            <div className="flex flex-wrap items-center gap-2.5 max-w-full overflow-x-auto py-1 scrollbar-none">
              {selectedDeals.map((deal) => (
                <div
                  key={deal.id}
                  className="flex items-center gap-2 bg-shell/55 rounded-xl border border-hairline p-1.5 pr-2.5 relative group shrink-0"
                >
                  <img
                    src={deal.productImage}
                    alt={deal.title}
                    className="h-8 w-8 rounded-lg object-cover"
                  />
                  <div className="flex flex-col max-w-[100px] sm:max-w-[120px]">
                    <span className="text-xs font-semibold text-fg truncate leading-tight">
                      {deal.title}
                    </span>
                    <span className="nums text-[10px] text-accent-deep dark:text-accent font-bold">
                      {formatPrice(deal.salePrice)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCompare(deal.id)}
                    aria-label="Remove deal from comparison"
                    className="rounded-full p-1 text-fg-muted hover:bg-shell-2 hover:text-danger transition-colors ml-1"
                  >
                    <X weight="bold" className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2.5 shrink-0 w-full md:w-auto justify-end">
              <button
                type="button"
                onClick={clearCompare}
                className="flex items-center gap-1 px-3 py-2 text-xs font-semibold text-fg-muted hover:text-fg transition-colors"
              >
                <Trash weight="regular" className="h-4 w-4" />
                Clear
              </button>
              <Button
                onClick={() => setModalOpen(true)}
                disabled={selectedDeals.length < 2}
                className="flex items-center gap-1.5 px-4 py-2.5 text-xs font-bold"
              >
                <ArrowsOutSimple weight="bold" className="h-4 w-4" />
                Compare Now
              </Button>
            </div>
          </Bezel>
        </motion.div>
      </AnimatePresence>

      {/* Comparison Modal Grid */}
      <ComparisonModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </>
  )
}
