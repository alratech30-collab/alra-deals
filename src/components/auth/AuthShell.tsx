import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { GlowBackground, Eyebrow } from '@/components/ui'

export function AuthShell({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
}: {
  eyebrow: string
  title: string
  subtitle: string
  children: ReactNode
  footer: ReactNode
}) {
  return (
    <div className="relative flex min-h-[100dvh] items-center justify-center bg-bg px-4 py-12 text-fg">
      <GlowBackground />
      <div className="relative w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center justify-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-black">
            <span className="text-lg font-bold">A</span>
          </span>
          <span className="text-xl font-semibold tracking-tight text-fg">Alra Deals</span>
        </Link>

        <div className="bezel-shell">
          <div className="bezel-core p-7 sm:p-8">
            <div className="flex flex-col gap-1.5">
              <Eyebrow>{eyebrow}</Eyebrow>
              <h1 className="font-serif text-2xl tracking-tight text-fg">{title}</h1>
              <p className="text-sm text-fg-muted">{subtitle}</p>
            </div>
            <div className="mt-6">{children}</div>
          </div>
        </div>

        <div className="mt-6 text-center text-sm text-fg-muted">{footer}</div>
      </div>
    </div>
  )
}

export function GoogleButton({
  onClick,
  disabled,
  label,
}: {
  onClick: () => void
  disabled?: boolean
  label: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 w-full items-center justify-center gap-2.5 rounded-lg border border-hairline-strong bg-surface text-sm font-semibold text-fg transition-colors hover:bg-surface-2 disabled:pointer-events-none disabled:opacity-50"
    >
      <GoogleIcon />
      {label}
    </button>
  )
}

function GoogleIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1Z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.99.66-2.26 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23Z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.1a6.6 6.6 0 0 1 0-4.2V7.06H2.18a11 11 0 0 0 0 9.88l3.66-2.84Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.3 9.14 5.38 12 5.38Z"
      />
    </svg>
  )
}
