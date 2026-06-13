import { useState } from 'react'
import { motion } from 'motion/react'
import {
  Plus,
  Trash,
  ShieldCheck,
  LinkSimple,
  Star,
  Copy,
  Check,
} from '@phosphor-icons/react'
import type { Category, Merchant } from '@/types'
import {
  getMerchants,
  CATEGORIES,
  createMerchant as apiCreateMerchant,
  deleteMerchant as apiDeleteMerchant,
} from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { Badge, Bezel, Button, Input, Modal, Select } from '@/components/ui'
import { StatCard } from '@/components/admin/StatCard'
import { formatCompact, formatPrice } from '@/lib/utils'
import { revealContainer, revealItem } from '@/lib/motion'

export function MerchantsPage() {
  const merchantsState = useAsync(getMerchants, [])
  const [merchants, setMerchants] = useState<Merchant[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)
  const [draftName, setDraftName] = useState('')
  const [draftCategory, setDraftCategory] = useState<Category>('Tech')
  const [draftUrl, setDraftUrl] = useState('')
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [createError, setCreateError] = useState<string | null>(null)

  const [prevMerchantsData, setPrevMerchantsData] = useState<Merchant[] | null>(null)
  if (merchantsState.data && merchantsState.data !== prevMerchantsData) {
    setPrevMerchantsData(merchantsState.data)
    setMerchants(merchantsState.data)
  }

  const totalRevenue = merchants.reduce((sum, m) => sum + m.revenueEstimate, 0)
  const avgCtr =
    merchants.length > 0
      ? (merchants.reduce((sum, m) => sum + m.clickThroughRate, 0) / merchants.length).toFixed(1)
      : '0'

  async function addMerchant() {
    const affiliateId = `ALRA-${draftName.slice(0, 4).toUpperCase() || 'NEW'}-${merchants.length + 1}`
    setCreateError(null)
    setModalOpen(false)
    try {
      const merchant = await apiCreateMerchant({
        name: draftName,
        category: draftCategory,
        affiliateUrl: draftUrl,
        affiliateId,
      })
      setMerchants((prev) => [merchant, ...prev])
      setDraftName('')
      setDraftUrl('')
    } catch (err) {
      setModalOpen(true)
      setCreateError(err instanceof Error ? err.message : 'Failed to create merchant.')
    }
  }

  function removeMerchant(id: string) {
    const snapshot = merchants
    setDeleteError(null)
    setMerchants((prev) => prev.filter((m) => m.id !== id))
    void apiDeleteMerchant(id).catch((err: Error) => {
      setMerchants(snapshot)
      setDeleteError(err.message)
    })
  }

  async function copyLink(merchant: Merchant) {
    const link = `${merchant.affiliateUrl}?ref=${merchant.affiliateId}`
    try {
      await navigator.clipboard.writeText(link)
      setCopied(merchant.id)
      setTimeout(() => setCopied(null), 1600)
    } catch {
      setCopied(null)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Partner merchants"
          value={String(merchants.length)}
          icon={<ShieldCheck weight="regular" className="h-5 w-5" />}
        />
        <StatCard
          label="Revenue estimate"
          value={formatPrice(totalRevenue)}
          icon={<Star weight="regular" className="h-5 w-5" />}
        />
        <StatCard
          label="Average CTR"
          value={`${avgCtr}%`}
          icon={<LinkSimple weight="regular" className="h-5 w-5" />}
        />
      </div>

      {deleteError && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {deleteError}
        </p>
      )}
      {createError && !modalOpen && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {createError}
        </p>
      )}

      <div className="flex justify-end">
        <Button withIcon onClick={() => setModalOpen(true)}>
          <Plus weight="bold" className="h-4 w-4" />
          Add merchant
        </Button>
      </div>

      <motion.div
        variants={revealContainer}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
      >
        {merchants.map((merchant) => (
          <motion.div key={merchant.id} variants={revealItem}>
            <Bezel coreClassName="flex h-full flex-col gap-4 p-5">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <img
                    src={merchant.logo}
                    alt={merchant.name}
                    className="h-12 w-12 rounded-xl object-cover"
                  />
                  <div className="flex flex-col">
                    <span className="flex items-center gap-1.5 font-medium text-fg">
                      {merchant.name}
                      {merchant.verified && (
                        <ShieldCheck weight="fill" className="h-4 w-4 text-accent" />
                      )}
                    </span>
                    <Badge tone="neutral" className="mt-1 w-fit">
                      {merchant.category}
                    </Badge>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Remove merchant"
                  onClick={() => removeMerchant(merchant.id)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-shell hover:text-danger"
                >
                  <Trash weight="regular" className="h-4 w-4" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2 border-y border-hairline py-4">
                <MiniStat label="Active" value={String(merchant.activeDeals)} />
                <MiniStat label="CTR" value={`${merchant.clickThroughRate}%`} />
                <MiniStat label="Revenue" value={formatCompact(merchant.revenueEstimate)} />
              </div>

              <button
                type="button"
                onClick={() => copyLink(merchant)}
                className="group flex items-center justify-between gap-2 rounded-xl border border-hairline bg-bg-soft px-3 py-2.5 text-left transition-colors hover:bg-shell"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle">
                    Affiliate link
                  </span>
                  <span className="nums truncate text-xs text-fg-muted">
                    {merchant.affiliateUrl}?ref={merchant.affiliateId}
                  </span>
                </span>
                {copied === merchant.id ? (
                  <Check weight="bold" className="h-4 w-4 shrink-0 text-accent" />
                ) : (
                  <Copy weight="regular" className="h-4 w-4 shrink-0 text-fg-subtle group-hover:text-fg" />
                )}
              </button>
            </Bezel>
          </motion.div>
        ))}
      </motion.div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Add merchant"
        description="Register a partner and generate an affiliate tracking id."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={addMerchant}>Add merchant</Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {createError && (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {createError}
            </p>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">Name</span>
            <Input value={draftName} onChange={(e) => setDraftName(e.target.value)} placeholder="Merchant name" />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">Category</span>
            <Select
              value={draftCategory}
              onChange={(e) => setDraftCategory(e.target.value as Category)}
              options={CATEGORIES.map((c) => ({ label: c, value: c }))}
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
              Affiliate URL
            </span>
            <Input value={draftUrl} onChange={(e) => setDraftUrl(e.target.value)} placeholder="https://" />
          </label>
        </div>
      </Modal>
    </div>
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="nums text-sm font-semibold text-fg">{value}</span>
      <span className="nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle">{label}</span>
    </div>
  )
}
