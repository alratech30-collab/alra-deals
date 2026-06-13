import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'
import { PageLoader } from '@/components/ui'

/**
 * Landing route for the Google OAuth redirect. The Supabase client parses the
 * session from the URL automatically; once it resolves we forward the user to
 * onboarding (first time) or the home page.
 */
export function AuthCallbackPage() {
  const { loading, session, profile } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (loading) return
    if (!session) {
      navigate('/login', { replace: true })
      return
    }
    if (profile && !profile.onboardingCompleted) {
      navigate('/onboarding', { replace: true })
    } else {
      navigate('/', { replace: true })
    }
  }, [loading, session, profile, navigate])

  return <PageLoader />
}
