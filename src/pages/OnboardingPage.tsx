import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { Sparkle, Tag, BellRinging, Warning } from '@phosphor-icons/react'
import { useAuth } from '@/context/AuthContext'
import { completeOnboarding, CATEGORIES } from '@/lib/api'
import type { Category } from '@/types'
import { GlowBackground, Eyebrow, Button, CategoryPill } from '@/components/ui'
import { easeOutExpo } from '@/lib/motion'

const alertOptions = [
  { key: 'emailAlerts' as const, title: 'Email alerts', description: 'A summary of new verified deals.' },
  { key: 'dealNotifications' as const, title: 'Deal notifications', description: 'Pings when a watched deal drops.' },
  { key: 'weeklyDigest' as const, title: 'Weekly deal digest', description: 'The best of the week, every Friday.' },
]

export function OnboardingPage() {
  const { user, refreshProfile } = useAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState(0)
  const [categories, setCategories] = useState<Category[]>([])
  const [alerts, setAlerts] = useState({
    emailAlerts: true,
    dealNotifications: true,
    weeklyDigest: false,
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function toggleCategory(c: Category) {
    setCategories((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]))
  }

  function toggleAlert(key: keyof typeof alerts) {
    setAlerts((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  async function finish(skip = false) {
    if (!user) {
      navigate('/login', { replace: true })
      return
    }
    setError(null)
    setSaving(true)
    try {
      await completeOnboarding(user.id, {
        favoriteCategories: skip ? [] : categories,
        emailAlerts: skip ? true : alerts.emailAlerts,
        dealNotifications: skip ? true : alerts.dealNotifications,
        weeklyDigest: skip ? false : alerts.weeklyDigest,
      })
      await refreshProfile()
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your preferences.')
      setSaving(false)
    }
  }

  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center bg-bg px-4 py-12 text-fg">
      <GlowBackground />
      <div className="relative w-full max-w-lg">
        {/* Progress */}
        <div className="mb-8 flex items-center justify-center gap-2">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === step ? 'w-8 bg-accent' : 'w-4 bg-hairline-strong'
              }`}
            />
          ))}
        </div>

        <div className="bezel-shell">
          <div className="bezel-core p-7 sm:p-9">
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.35, ease: easeOutExpo }}
              >
                {step === 0 && (
                  <div className="flex flex-col gap-5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
                      <Sparkle weight="fill" className="h-6 w-6" />
                    </span>
                    <div className="flex flex-col gap-2">
                      <Eyebrow>Step 1 of 3</Eyebrow>
                      <h1 className="font-serif text-3xl tracking-tight text-fg">
                        Find Better Deals Faster
                      </h1>
                      <p className="text-fg-muted">
                        Discover verified discounts from trusted stores.
                      </p>
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <Button onClick={() => setStep(1)} withIcon className="flex-1">
                        Continue
                      </Button>
                      <Button variant="ghost" onClick={() => finish(true)} disabled={saving}>
                        Skip
                      </Button>
                    </div>
                  </div>
                )}

                {step === 1 && (
                  <div className="flex flex-col gap-5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
                      <Tag weight="fill" className="h-6 w-6" />
                    </span>
                    <div className="flex flex-col gap-2">
                      <Eyebrow>Step 2 of 3</Eyebrow>
                      <h1 className="font-serif text-3xl tracking-tight text-fg">
                        Personalize Your Deals
                      </h1>
                      <p className="text-fg-muted">Pick the categories you care about most.</p>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-2">
                      {CATEGORIES.map((c) => (
                        <CategoryPill
                          key={c}
                          label={c}
                          active={categories.includes(c)}
                          onClick={() => toggleCategory(c)}
                        />
                      ))}
                    </div>
                    <div className="mt-2 flex items-center gap-3">
                      <Button variant="outline" onClick={() => setStep(0)}>
                        Back
                      </Button>
                      <Button onClick={() => setStep(2)} withIcon className="flex-1">
                        Continue
                      </Button>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="flex flex-col gap-5">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent/15 text-accent">
                      <BellRinging weight="fill" className="h-6 w-6" />
                    </span>
                    <div className="flex flex-col gap-2">
                      <Eyebrow>Step 3 of 3</Eyebrow>
                      <h1 className="font-serif text-3xl tracking-tight text-fg">Get Deal Alerts</h1>
                      <p className="text-fg-muted">Choose how you want to hear about new deals.</p>
                    </div>
                    <div className="mt-1 flex flex-col divide-y divide-[var(--hairline)]">
                      {alertOptions.map((opt) => (
                        <div key={opt.key} className="flex items-center justify-between gap-4 py-3">
                          <div className="flex flex-col">
                            <span className="text-sm font-medium text-fg">{opt.title}</span>
                            <span className="text-xs text-fg-muted">{opt.description}</span>
                          </div>
                          <Toggle on={alerts[opt.key]} onClick={() => toggleAlert(opt.key)} />
                        </div>
                      ))}
                    </div>

                    {error && (
                      <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger">
                        <Warning weight="fill" className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    <div className="mt-2 flex items-center gap-3">
                      <Button variant="outline" onClick={() => setStep(1)} disabled={saving}>
                        Back
                      </Button>
                      <Button onClick={() => finish(false)} disabled={saving} withIcon className="flex-1">
                        {saving ? 'Saving...' : 'Finish'}
                      </Button>
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      </div>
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
