import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { EnvelopeSimple, Lock, Warning } from '@phosphor-icons/react'
import { useAuth } from '@/context/AuthContext'
import { AuthShell, GoogleButton } from '@/components/auth/AuthShell'
import { Button, Input } from '@/components/ui'

interface LocationState {
  from?: { pathname: string }
}

export function LoginPage() {
  const { signInWithEmail, signInWithGoogle } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = (location.state as LocationState | null)?.from?.pathname ?? '/'

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await signInWithEmail(email.trim(), password)
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.')
    } finally {
      setLoading(false)
    }
  }

  async function handleGoogle() {
    setError(null)
    setGoogleLoading(true)
    try {
      await signInWithGoogle()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in failed.')
      setGoogleLoading(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Welcome back"
      title="Sign in to Alra Deals"
      subtitle="Track verified discounts and your saved deals."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-semibold text-accent-deep hover:underline dark:text-accent">
            Create an account
          </Link>
        </>
      }
    >
      <GoogleButton onClick={handleGoogle} disabled={googleLoading || loading} label="Continue with Google" />

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-hairline" />
        <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">or</span>
        <span className="h-px flex-1 bg-hairline" />
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5">
          <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">Email</span>
          <Input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            leftIcon={<EnvelopeSimple weight="regular" className="h-4 w-4" />}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">Password</span>
          <Input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            autoComplete="current-password"
            leftIcon={<Lock weight="regular" className="h-4 w-4" />}
          />
        </label>

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-danger/30 bg-danger/10 px-3 py-2.5 text-sm text-danger">
            <Warning weight="fill" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <Button type="submit" disabled={loading} className="mt-1 w-full">
          {loading ? 'Signing in...' : 'Sign in'}
        </Button>
      </form>
    </AuthShell>
  )
}
