import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { EnvelopeSimple, Lock, User as UserIcon, Warning, CheckCircle } from '@phosphor-icons/react'
import { useAuth } from '@/context/AuthContext'
import { AuthShell, GoogleButton } from '@/components/auth/AuthShell'
import { Button, Input } from '@/components/ui'

export function RegisterPage() {
  const { signUpWithEmail, signInWithGoogle } = useAuth()
  const navigate = useNavigate()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [googleLoading, setGoogleLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState(false)

  function validate(): string | null {
    if (name.trim().length < 2) return 'Please enter your name.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Please enter a valid email.'
    if (password.length < 6) return 'Password must be at least 6 characters.'
    return null
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const validationError = validate()
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setLoading(true)
    try {
      const { needsConfirmation } = await signUpWithEmail(name.trim(), email.trim(), password)
      if (needsConfirmation) {
        setConfirmation(true)
      } else {
        navigate('/onboarding', { replace: true })
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create account.')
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
      setError(err instanceof Error ? err.message : 'Google sign-up failed.')
      setGoogleLoading(false)
    }
  }

  if (confirmation) {
    return (
      <AuthShell
        eyebrow="Almost there"
        title="Confirm your email"
        subtitle="We sent a confirmation link to finish setting up your account."
        footer={
          <Link to="/login" className="font-semibold text-accent-deep hover:underline dark:text-accent">
            Back to sign in
          </Link>
        }
      >
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <CheckCircle weight="fill" className="h-10 w-10 text-accent" />
          <p className="text-sm text-fg-muted">
            Check <span className="font-medium text-fg">{email}</span> and click the link to verify.
            Once verified, sign in to start your onboarding.
          </p>
        </div>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      eyebrow="Get started"
      title="Create your account"
      subtitle="Join Alra Deals to save and track verified discounts."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-accent-deep hover:underline dark:text-accent">
            Sign in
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
          <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">Name</span>
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            autoComplete="name"
            leftIcon={<UserIcon weight="regular" className="h-4 w-4" />}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="nums text-[10px] uppercase tracking-[0.16em] text-fg-subtle">Email</span>
          <Input
            type="email"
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
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 6 characters"
            autoComplete="new-password"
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
          {loading ? 'Creating account...' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  )
}
