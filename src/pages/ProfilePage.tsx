import { useState } from 'react'
import { motion } from 'motion/react'
import { BookmarkSimple, ClockCounterClockwise, SlidersHorizontal, Check, PencilSimple } from '@phosphor-icons/react'
import type { Category, Deal, User } from '@/types'
import { getCurrentUser, getDeals, CATEGORIES, updateUserPreferences, updateUserProfile } from '@/lib/api'
import { Button, Bezel, Badge, Eyebrow, CategoryPill, Modal, Input } from '@/components/ui'
import { useAsync } from '@/hooks/useAsync'
import { useMerchantMap } from '@/hooks/useMerchantMap'
import { DealCard } from '@/components/DealCard'
import { SkeletonCard } from '@/components/SkeletonCard'
import { formatDate } from '@/lib/utils'
import { revealContainer, viewportOnce } from '@/lib/motion'
import { useAuth } from '@/context/AuthContext'

type NotificationKey = keyof User['notifications']

const notificationLabels: Record<NotificationKey, { title: string; description: string }> = {
  emailDigest: { title: 'Daily email digest', description: 'A morning summary of new verified deals.' },
  priceDrops: { title: 'Price drop alerts', description: 'Ping me when a saved deal drops further.' },
  weeklyRoundup: { title: 'Weekly roundup', description: 'The top deals from the week, every Friday.' },
  pushAlerts: { title: 'Push alerts', description: 'Real-time pushes for high-score deals.' },
}

export function ProfilePage() {
  const { refreshProfile } = useAuth()
  const [profileRev, setProfileRev] = useState(0)
  const userState = useAsync(getCurrentUser, [profileRev])
  const dealsState = useAsync(() => getDeals({ sort: 'score' }), [])
  const merchants = useMerchantMap()

  const [prefs, setPrefs] = useState<Category[]>([])
  const [notifications, setNotifications] = useState<User['notifications'] | null>(null)
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [prevUserData, setPrevUserData] = useState<User | null>(null)

  // Profile info editing state
  const [editModalOpen, setEditModalOpen] = useState(false)
  const [editName, setEditName] = useState('')
  const [editAvatarUrl, setEditAvatarUrl] = useState('')
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState<string | null>(null)

  if (userState.data && userState.data !== prevUserData) {
    setPrevUserData(userState.data)
    setPrefs(userState.data.preferredCategories)
    setNotifications(userState.data.notifications)
    setEditName(userState.data.name)
    setEditAvatarUrl(userState.data.avatar)
  }

  async function handleSaveProfile() {
    if (!userState.data) return
    if (!editName.trim()) {
      setEditError('Name is required.')
      return
    }
    setEditSaving(true)
    setEditError(null)
    try {
      await updateUserProfile(userState.data.id, {
        fullName: editName.trim(),
        avatarUrl: editAvatarUrl.trim() || null,
      })
      await refreshProfile()
      setProfileRev((v) => v + 1)
      setEditModalOpen(false)
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Failed to update profile.')
    } finally {
      setEditSaving(false)
    }
  }

  const user = userState.data
  const allDeals = dealsState.data ?? []
  const byId = (id: string): Deal | undefined => allDeals.find((d) => d.id === id)

  const savedDeals = (user?.savedDeals ?? [])
    .map((s) => byId(s.dealId))
    .filter((d): d is Deal => Boolean(d))
  const viewedDeals = (user?.viewedDeals ?? [])
    .map((v) => byId(v.dealId))
    .filter((d): d is Deal => Boolean(d))

  function togglePref(category: Category) {
    setPrefs((prev) =>
      prev.includes(category) ? prev.filter((c) => c !== category) : [...prev, category],
    )
  }

  function toggleNotification(key: NotificationKey) {
    setNotifications((prev) => (prev ? { ...prev, [key]: !prev[key] } : prev))
  }

  async function savePreferences() {
    if (!user || !notifications) return
    setSaveState('saving')
    try {
      await updateUserPreferences(user.id, {
        favoriteCategories: prefs,
        notifications,
      })
      setSaveState('saved')
      setTimeout(() => setSaveState('idle'), 2000)
    } catch {
      setSaveState('idle')
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      {/* Header */}
      <Bezel coreClassName="flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {user ? (
            <img
              src={user.avatar}
              alt={user.name}
              className="h-16 w-16 rounded-2xl object-cover"
            />
          ) : (
            <div className="h-16 w-16 animate-pulse rounded-2xl bg-shell" />
          )}
          <div className="flex flex-col gap-1">
            <Eyebrow>Member profile</Eyebrow>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-2xl text-fg">{user?.name ?? 'Loading'}</h1>
              {user && (
                <button
                  type="button"
                  onClick={() => {
                    setEditName(user.name)
                    setEditAvatarUrl(user.avatar)
                    setEditError(null)
                    setEditModalOpen(true)
                  }}
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-fg-subtle transition-colors hover:bg-shell hover:text-fg"
                  title="Edit profile information"
                >
                  <PencilSimple weight="regular" className="h-4 w-4" />
                </button>
              )}
            </div>
            <span className="nums text-sm text-fg-subtle">
              {user ? `Joined ${formatDate(user.joinedAt)}` : ''}
            </span>
          </div>
        </div>
        <div className="flex gap-6">
          <HeaderStat label="Saved" value={savedDeals.length} />
          <HeaderStat label="Viewed" value={viewedDeals.length} />
          <HeaderStat label="Categories" value={prefs.length} />
        </div>
      </Bezel>

      {/* Saved deals */}
      <section className="mt-14">
        <SectionTitle icon={<BookmarkSimple weight="fill" className="h-5 w-5 text-accent" />} title="Saved deals" />
        {dealsState.loading ? (
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : savedDeals.length === 0 ? (
          <EmptyState text="No saved deals yet. Tap a deal to keep it here." />
        ) : (
          <motion.div
            variants={revealContainer}
            initial="hidden"
            whileInView="visible"
            viewport={viewportOnce}
            className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
          >
            {savedDeals.map((deal) => (
              <DealCard key={deal.id} deal={deal} merchantName={merchants[deal.merchantId]} />
            ))}
          </motion.div>
        )}
      </section>

      {/* Viewed history */}
      <section className="mt-14">
        <SectionTitle
          icon={<ClockCounterClockwise weight="regular" className="h-5 w-5 text-fg-muted" />}
          title="Recently viewed"
        />
        <div className="mt-6 flex flex-col gap-3">
          {viewedDeals.map((deal) => (
            <a
              key={deal.id}
              href={`/deal/${deal.id}`}
              className="group flex items-center gap-4 rounded-xl border border-hairline bg-surface p-3 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-card-hover)]"
            >
              <img
                src={deal.productImage}
                alt={deal.title}
                className="h-12 w-16 rounded-lg object-cover"
              />
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="text-xs font-medium text-fg-subtle">{deal.category}</span>
                <span className="truncate text-sm font-medium text-fg">{deal.title}</span>
              </div>
              <Badge tone="accent" mono>
                {deal.dealScore.toFixed(1)}
              </Badge>
            </a>
          ))}
        </div>
      </section>

      <div className="mt-14 grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Preferences */}
        <Bezel coreClassName="p-6">
          <SectionTitle
            icon={<SlidersHorizontal weight="regular" className="h-5 w-5 text-fg-muted" />}
            title="Preferred categories"
            compact
          />
          <p className="mt-2 text-sm text-fg-muted">
            We rank these higher in your feed and alerts.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <CategoryPill
                key={c}
                label={c}
                active={prefs.includes(c)}
                onClick={() => togglePref(c)}
              />
            ))}
          </div>
        </Bezel>

        {/* Notification settings */}
        <Bezel coreClassName="p-6">
          <SectionTitle title="Notifications" compact />
          <div className="mt-4 flex flex-col divide-y divide-[var(--hairline)]">
            {notifications &&
              (Object.keys(notificationLabels) as NotificationKey[]).map((key) => (
                <div key={key} className="flex items-center justify-between gap-4 py-3">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-fg">
                      {notificationLabels[key].title}
                    </span>
                    <span className="text-xs text-fg-muted">
                      {notificationLabels[key].description}
                    </span>
                  </div>
                  <Toggle on={notifications[key]} onClick={() => toggleNotification(key)} />
                </div>
              ))}
          </div>
        </Bezel>
      </div>

      <div className="mt-8 flex items-center justify-end gap-3">
        {saveState === 'saved' && (
          <span className="flex items-center gap-1.5 text-sm text-accent-deep dark:text-accent">
            <Check weight="bold" className="h-4 w-4" />
            Preferences saved
          </span>
        )}
        <Button onClick={savePreferences} disabled={!user || saveState === 'saving'}>
          {saveState === 'saving' ? 'Saving...' : 'Save changes'}
        </Button>
      </div>

      {/* Edit Profile Modal */}
      <Modal
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit profile info"
        description="Update your personal details and avatar."
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditModalOpen(false)} disabled={editSaving}>
              Cancel
            </Button>
            <Button onClick={handleSaveProfile} disabled={editSaving}>
              {editSaving ? 'Saving...' : 'Save changes'}
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-4">
          {editError && (
            <p className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
              {editError}
            </p>
          )}
          <label className="flex flex-col gap-1.5">
            <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">Full Name</span>
            <Input
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              placeholder="Your name"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">Avatar Image URL</span>
            <Input
              value={editAvatarUrl}
              onChange={(e) => setEditAvatarUrl(e.target.value)}
              placeholder="https://example.com/avatar.jpg"
            />
          </label>
          {editAvatarUrl.trim() && (
            <div className="flex flex-col gap-1.5">
              <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">Preview</span>
              <img
                src={editAvatarUrl.trim()}
                alt="Avatar preview"
                className="h-16 w-16 rounded-2xl object-cover border border-hairline"
                onError={(e) => {
                  e.currentTarget.style.display = 'none'
                }}
                onLoad={(e) => {
                  e.currentTarget.style.display = ''
                }}
              />
            </div>
          )}
        </div>
      </Modal>
    </div>
  )
}

function HeaderStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex flex-col items-center">
      <span className="nums text-2xl font-semibold text-fg">{value}</span>
      <span className="nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle">{label}</span>
    </div>
  )
}

function SectionTitle({
  icon,
  title,
  compact,
}: {
  icon?: React.ReactNode
  title: string
  compact?: boolean
}) {
  return (
    <h2
      className={
        compact
          ? 'flex items-center gap-2 font-serif text-lg text-fg'
          : 'flex items-center gap-2 font-serif text-2xl tracking-tight text-fg'
      }
    >
      {icon}
      {title}
    </h2>
  )
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className="mt-6 rounded-xl border border-dashed border-hairline-strong bg-surface p-10 text-center text-sm text-fg-muted">
      {text}
    </div>
  )
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors ${
        on ? 'border-accent/40 bg-accent/80' : 'border-hairline bg-shell'
      }`}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className={`absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full ${
          on ? 'right-1 bg-black' : 'left-1 bg-fg-subtle'
        }`}
      />
    </button>
  )
}
