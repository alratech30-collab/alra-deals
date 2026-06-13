import { useState } from 'react'
import { motion } from 'motion/react'
import { Sun, Moon } from '@phosphor-icons/react'
import { useTheme } from '@/context/ThemeContext'
import { Bezel, Button, Input, Select } from '@/components/ui'
import { cn } from '@/lib/utils'

interface PipelineToggle {
  key: string
  title: string
  description: string
  on: boolean
}

const initialToggles: PipelineToggle[] = [
  {
    key: 'autopublish',
    title: 'Auto-publish verified deals',
    description: 'Publish to the live feed once a deal clears verification.',
    on: true,
  },
  {
    key: 'rescore',
    title: 'Hourly re-scoring',
    description: 'Recompute deal scores against fresh price history every hour.',
    on: true,
  },
  {
    key: 'expire',
    title: 'Auto-expire listings',
    description: 'Remove deals from the feed at their expiry time.',
    on: true,
  },
  {
    key: 'lowscore',
    title: 'Hold low-score deals',
    description: 'Keep deals under a score of 6 in review instead of publishing.',
    on: false,
  },
]

export function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [toggles, setToggles] = useState(initialToggles)
  const [workspace, setWorkspace] = useState('Alra Deals')
  const [threshold, setThreshold] = useState('6.0')
  const [cadence, setCadence] = useState('hourly')

  function toggle(key: string) {
    setToggles((prev) => prev.map((t) => (t.key === key ? { ...t, on: !t.on } : t)))
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      {/* Workspace */}
      <Bezel coreClassName="p-6">
        <h3 className="font-serif text-lg text-fg">Workspace</h3>
        <p className="mt-1 text-sm text-fg-muted">General details for this console.</p>
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-1.5">
            <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
              Workspace name
            </span>
            <Input value={workspace} onChange={(e) => setWorkspace(e.target.value)} />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
              Refresh cadence
            </span>
            <Select
              value={cadence}
              onChange={(e) => setCadence(e.target.value)}
              options={[
                { label: 'Every 30 minutes', value: '30m' },
                { label: 'Hourly', value: 'hourly' },
                { label: 'Every 4 hours', value: '4h' },
              ]}
            />
          </label>
        </div>
      </Bezel>

      {/* Appearance */}
      <Bezel coreClassName="p-6">
        <h3 className="font-serif text-lg text-fg">Appearance</h3>
        <p className="mt-1 text-sm text-fg-muted">Theme applies across the console and site.</p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <ThemeOption
            label="Dark"
            active={theme === 'dark'}
            onClick={() => setTheme('dark')}
            icon={<Moon weight="fill" className="h-4 w-4" />}
          />
          <ThemeOption
            label="Light"
            active={theme === 'light'}
            onClick={() => setTheme('light')}
            icon={<Sun weight="fill" className="h-4 w-4" />}
          />
        </div>
      </Bezel>

      {/* Pipeline */}
      <Bezel coreClassName="p-6">
        <h3 className="font-serif text-lg text-fg">Pipeline</h3>
        <p className="mt-1 text-sm text-fg-muted">Control how the agents publish and score deals.</p>

        <label className="mt-5 flex flex-col gap-1.5">
          <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">
            Minimum publish score
          </span>
          <Input
            type="number"
            step="0.1"
            value={threshold}
            onChange={(e) => setThreshold(e.target.value)}
            className="sm:w-40"
          />
        </label>

        <div className="mt-5 flex flex-col divide-y divide-[var(--hairline)]">
          {toggles.map((t) => (
            <div key={t.key} className="flex items-center justify-between gap-4 py-3">
              <div className="flex flex-col">
                <span className="text-sm font-medium text-fg">{t.title}</span>
                <span className="text-xs text-fg-muted">{t.description}</span>
              </div>
              <Toggle on={t.on} onClick={() => toggle(t.key)} />
            </div>
          ))}
        </div>
      </Bezel>

      <div className="flex justify-end gap-3">
        <Button variant="ghost">Reset</Button>
        <Button>Save changes</Button>
      </div>
    </div>
  )
}

function ThemeOption({
  label,
  active,
  onClick,
  icon,
}: {
  label: string
  active: boolean
  onClick: () => void
  icon: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm transition-colors',
        active
          ? 'border-accent/40 bg-accent/12 text-accent-deep dark:text-accent'
          : 'border-hairline bg-shell text-fg-muted hover:text-fg',
      )}
    >
      {icon}
      {label}
    </button>
  )
}

function Toggle({ on, onClick }: { on: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      onClick={onClick}
      className={cn(
        'relative h-6 w-11 shrink-0 rounded-full border transition-colors',
        on ? 'border-accent/40 bg-accent/80' : 'border-hairline bg-shell',
      )}
    >
      <motion.span
        layout
        transition={{ type: 'spring', stiffness: 500, damping: 32 }}
        className={cn(
          'absolute top-1/2 h-4 w-4 -translate-y-1/2 rounded-full',
          on ? 'right-1 bg-black' : 'left-1 bg-fg-subtle',
        )}
      />
    </button>
  )
}
