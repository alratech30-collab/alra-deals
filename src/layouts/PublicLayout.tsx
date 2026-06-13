import { Suspense, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { TopNavbar } from '@/components/TopNavbar'
import { Footer } from '@/components/Footer'
import { GlowBackground, PageLoader } from '@/components/ui'
import { ComparisonBar } from '@/components/ComparisonBar'

export function PublicLayout() {
  const { pathname } = useLocation()

  // Scroll to top on route change.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [pathname])

  return (
    <div className="relative min-h-[100dvh] bg-bg text-fg">
      <GlowBackground />
      <TopNavbar />
      <main className="pt-16">
        <Suspense fallback={<PageLoader />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
      <ComparisonBar />
    </div>
  )
}
