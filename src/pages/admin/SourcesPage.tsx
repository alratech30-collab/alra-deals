import { useState } from 'react'
import { motion } from 'motion/react'
import {
  Plus,
  Trash,
  PencilSimple,
  Plugs,
  PlugsConnected,
  Lightning,
  Clock,
  Warning,
} from '@phosphor-icons/react'
import {
  getDealSources,
  createDealSource,
  updateDealSource,
  deleteDealSource,
  type DealSource,
  type DealSourceType,
} from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { Badge, Bezel, Button, Input, Modal, Select } from '@/components/ui'
import { StatCard } from '@/components/admin/StatCard'
import { cn } from '@/lib/utils'
import { revealContainer, revealItem } from '@/lib/motion'

const SOURCE_TYPES: { label: string; value: DealSourceType }[] = [
  { label: 'Simulated (dev only — disabled in prod)', value: 'simulated' },
  { label: 'Amazon PA-API', value: 'amazon_paapi' },
  { label: 'Walmart IO', value: 'walmart_io' },
  { label: 'Custom REST API', value: 'custom_api' },
]

const typeLabel: Record<DealSourceType, string> = {
  simulated: 'Simulated',
  amazon_paapi: 'Amazon PA-API',
  walmart_io: 'Walmart IO',
  custom_api: 'Custom API',
}

interface DraftState {
  id?: string
  name: string
  slug: string
  sourceType: DealSourceType
  enabled: boolean
  priority: string
  scheduleCron: string
  configText: string
  credentialsText: string
}

const emptyDraft: DraftState = {
  name: '',
  slug: '',
  sourceType: 'custom_api',
  enabled: true,
  priority: '100',
  scheduleCron: '',
  configText: '{\n  "max_items": 12\n}',
  credentialsText: '{}',
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

export function SourcesPage() {
  const sourcesState = useAsync(getDealSources, [])
  const [sources, setSources] = useState<DealSource[]>([])
  const [modalOpen, setModalOpen] = useState(false)
  const [draft, setDraft] = useState<DraftState>(emptyDraft)
  const [formError, setFormError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [prevSourcesData, setPrevSourcesData] = useState<DealSource[] | null>(null)
  if (sourcesState.data && sourcesState.data !== prevSourcesData) {
    setPrevSourcesData(sourcesState.data)
    setSources(sourcesState.data)
  }

  const enabledCount = sources.filter((s) => s.enabled).length
  const activeConnectorLabel =
    sources
      .filter((s) => s.enabled)
      .map((s) => s.name)
      .join(', ') || 'None'

  function openCreate() {
    setDraft(emptyDraft)
    setFormError(null)
    setModalOpen(true)
  }

  function openEdit(source: DealSource) {
    setDraft({
      id: source.id,
      name: source.name,
      slug: source.slug,
      sourceType: source.sourceType,
      enabled: source.enabled,
      priority: String(source.priority),
      scheduleCron: source.scheduleCron ?? '',
      configText: JSON.stringify(source.config ?? {}, null, 2),
      credentialsText: JSON.stringify(source.credentials ?? {}, null, 2),
    })
    setFormError(null)
    setModalOpen(true)
  }

  async function save() {
    let config: Record<string, unknown>
    let credentials: Record<string, unknown>
    try {
      config = draft.configText.trim() ? JSON.parse(draft.configText) : {}
    } catch {
      setFormError('Config must be valid JSON.')
      return
    }
    try {
      credentials = draft.credentialsText.trim() ? JSON.parse(draft.credentialsText) : {}
    } catch {
      setFormError('Credentials must be valid JSON.')
      return
    }
    if (!draft.name.trim()) {
      setFormError('Name is required.')
      return
    }
    const slug = draft.slug.trim() || slugify(draft.name)
    const priority = Number(draft.priority) || 100

    setSaving(true)
    setFormError(null)
    try {
      if (draft.id) {
        const updated = await updateDealSource(draft.id, {
          name: draft.name.trim(),
          slug,
          sourceType: draft.sourceType,
          enabled: draft.enabled,
          priority,
          scheduleCron: draft.scheduleCron.trim() || null,
          config,
          credentials,
        })
        setSources((prev) => prev.map((s) => (s.id === updated.id ? updated : s)))
      } else {
        const created = await createDealSource({
          name: draft.name.trim(),
          slug,
          sourceType: draft.sourceType,
          enabled: draft.enabled,
          priority,
          scheduleCron: draft.scheduleCron.trim() || null,
          config,
          credentials,
        })
        setSources((prev) => [...prev, created].sort((a, b) => a.priority - b.priority))
      }
      setModalOpen(false)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save source.')
    } finally {
      setSaving(false)
    }
  }

  async function toggleEnabled(source: DealSource) {
    const next = !source.enabled
    setActionError(null)
    setSources((prev) => prev.map((s) => (s.id === source.id ? { ...s, enabled: next } : s)))
    try {
      await updateDealSource(source.id, { enabled: next })
    } catch (err) {
      setSources((prev) => prev.map((s) => (s.id === source.id ? { ...s, enabled: !next } : s)))
      setActionError(err instanceof Error ? err.message : 'Failed to update source.')
    }
  }

  function removeSource(id: string) {
    const snapshot = sources
    setActionError(null)
    setSources((prev) => prev.filter((s) => s.id !== id))
    void deleteDealSource(id).catch((err: Error) => {
      setSources(snapshot)
      setActionError(err.message)
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Configured sources"
          value={String(sources.length)}
          icon={<Plugs weight="regular" className="h-5 w-5" />}
        />
        <StatCard
          label="Enabled"
          value={String(enabledCount)}
          icon={<PlugsConnected weight="regular" className="h-5 w-5" />}
        />
        <StatCard
          label="Active connector"
          value={activeConnectorLabel}
          icon={<Lightning weight="regular" className="h-5 w-5" />}
        />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl text-sm text-fg-muted">
          Data sources are pluggable connectors. Enable Amazon PA-API, Walmart IO, or a custom API
          and add credentials here — the daily pipeline (and Run now on Agents) only scrapes enabled
          sources. With none enabled, scrape completes empty and sync is skipped.
        </p>
        <Button withIcon onClick={openCreate}>
          <Plus weight="bold" className="h-4 w-4" />
          Add source
        </Button>
      </div>

      {actionError && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {actionError}
        </p>
      )}

      {sourcesState.loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl bg-shell" />
          ))}
        </div>
      ) : sources.length === 0 ? (
        <Bezel coreClassName="flex flex-col items-center gap-3 p-10 text-center">
          <Plugs weight="regular" className="h-8 w-8 text-fg-subtle" />
          <p className="text-sm text-fg-muted">No sources configured yet. Add one to get started.</p>
        </Bezel>
      ) : (
        <motion.div
          variants={revealContainer}
          initial="hidden"
          animate="visible"
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          {sources.map((source) => (
            <motion.div key={source.id} variants={revealItem}>
              <Bezel coreClassName="flex h-full flex-col gap-4 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-col gap-1.5">
                    <span className="font-medium text-fg">{source.name}</span>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="blue">{typeLabel[source.sourceType]}</Badge>
                      <Badge tone={source.enabled ? 'accent' : 'neutral'}>
                        {source.enabled ? 'Enabled' : 'Disabled'}
                      </Badge>
                      <Badge tone="outline" mono>
                        slug: {source.slug}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label="Edit source"
                      onClick={() => openEdit(source)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-shell hover:text-fg"
                    >
                      <PencilSimple weight="regular" className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Delete source"
                      onClick={() => removeSource(source.id)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-shell hover:text-danger"
                    >
                      <Trash weight="regular" className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 border-y border-hairline py-3">
                  <MiniStat label="Priority" value={String(source.priority)} />
                  <MiniStat
                    label="Last run"
                    value={
                      source.lastRunAt
                        ? new Date(source.lastRunAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                          })
                        : '--'
                    }
                  />
                  <MiniStat label="Status" value={source.lastStatus ?? '--'} />
                </div>

                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle">
                    {source.scheduleCron ? (
                      <>
                        <Clock weight="regular" className="h-3.5 w-3.5" />
                        {source.scheduleCron}
                      </>
                    ) : (
                      'Daily pipeline'
                    )}
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={source.enabled}
                    onClick={() => toggleEnabled(source)}
                    className={cn(
                      'relative h-6 w-11 rounded-full transition-colors',
                      source.enabled ? 'bg-accent' : 'bg-surface-2',
                    )}
                  >
                    <span
                      className={cn(
                        'absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform',
                        source.enabled ? 'translate-x-[22px]' : 'translate-x-0.5',
                      )}
                    />
                  </button>
                </div>
              </Bezel>
            </motion.div>
          ))}
        </motion.div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={draft.id ? 'Edit source' : 'Add source'}
        description="Connectors read non-secret settings from config and API keys from credentials."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={save} disabled={saving}>
              {saving ? 'Saving...' : draft.id ? 'Save changes' : 'Add source'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {formError && (
            <div className="flex items-center gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              <Warning weight="fill" className="h-4 w-4 shrink-0" />
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Name">
              <Input
                value={draft.name}
                onChange={(e) =>
                  setDraft((d) => ({
                    ...d,
                    name: e.target.value,
                    slug: d.id ? d.slug : slugify(e.target.value),
                  }))
                }
                placeholder="My source"
              />
            </Field>
            <Field label="Slug">
              <Input
                value={draft.slug}
                onChange={(e) => setDraft((d) => ({ ...d, slug: e.target.value }))}
                placeholder="my-source"
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Type">
              <Select
                value={draft.sourceType}
                onChange={(e) =>
                  setDraft((d) => ({ ...d, sourceType: e.target.value as DealSourceType }))
                }
                options={SOURCE_TYPES}
              />
            </Field>
            <Field label="Priority (lower runs first)">
              <Input
                type="number"
                value={draft.priority}
                onChange={(e) => setDraft((d) => ({ ...d, priority: e.target.value }))}
              />
            </Field>
          </div>
          <Field label="Schedule cron (optional, info only)">
            <Input
              value={draft.scheduleCron}
              onChange={(e) => setDraft((d) => ({ ...d, scheduleCron: e.target.value }))}
              placeholder="0 6 * * *"
            />
          </Field>
          <label className="flex items-center gap-2.5">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft((d) => ({ ...d, enabled: e.target.checked }))}
              className="h-4 w-4 rounded border-hairline accent-[var(--color-accent)]"
            />
            <span className="text-sm text-fg">Enabled (included in the daily pipeline)</span>
          </label>
          <Field label="Config (JSON)">
            <JsonArea
              value={draft.configText}
              onChange={(v) => setDraft((d) => ({ ...d, configText: v }))}
            />
          </Field>
          <Field label="Credentials (JSON, admin-only)">
            <JsonArea
              value={draft.credentialsText}
              onChange={(v) => setDraft((d) => ({ ...d, credentialsText: v }))}
            />
          </Field>
        </div>
      </Modal>
    </div>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">{label}</span>
      {children}
    </label>
  )
}

function JsonArea({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      rows={4}
      spellCheck={false}
      className={cn(
        'w-full rounded-lg border border-hairline bg-surface p-3 nums text-xs text-fg',
        'transition-colors duration-200 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/30',
      )}
    />
  )
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col">
      <span className="nums truncate text-sm font-semibold text-fg">{value}</span>
      <span className="nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle">{label}</span>
    </div>
  )
}
