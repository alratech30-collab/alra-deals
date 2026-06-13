import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { PageLoader } from '@/components/ui'

interface ProtectedRouteProps {
  children: ReactNode
  /** When true, redirect users who have not finished onboarding. */
  requireOnboarded?: boolean
  /** When true, only users with role `admin` may access (others go home). */
  requireAdmin?: boolean
}

/**
 * Gate for authenticated areas (Profile, Saved Deals, Admin). Unauthenticated
 * users are sent to the login screen; the original location is remembered so we
 * can return them there after they sign in.
 */
export function ProtectedRoute({
  children,
  requireOnboarded = true,
  requireAdmin = false,
}: ProtectedRouteProps) {
  const { session, profile, loading } = useAuth()
  const location = useLocation()

  if (loading) return <PageLoader />

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  if (requireOnboarded && profile && !profile.onboardingCompleted) {
    return <Navigate to="/onboarding" replace />
  }

  if (requireAdmin && profile?.role !== 'admin') {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
