import { Link } from 'react-router-dom'
import { GlowBackground } from '@/components/ui'

export function NotFoundPage() {
  return (
    <div className="relative flex min-h-[100dvh] flex-col items-center justify-center bg-bg px-4 text-center">
      <GlowBackground />
      <span className="nums text-7xl font-semibold text-fg">404</span>
      <h1 className="mt-4 font-serif text-3xl text-fg">This page drifted off the feed</h1>
      <p className="mt-2 max-w-md text-fg-muted">
        The deal or page you were looking for is no longer here.
      </p>
      <Link
        to="/"
        className="mt-8 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-medium text-black transition-colors hover:bg-accent-soft"
      >
        Back to home
      </Link>
    </div>
  )
}
