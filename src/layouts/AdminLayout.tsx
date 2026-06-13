import { Suspense, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { List, X, MagnifyingGlass, SignOut } from '@phosphor-icons/react'
import { SidebarNavigation } from '@/components/admin/SidebarNavigation'
import { ThemeToggle, Input, PageLoader } from '@/components/ui'
import { useAuth } from '@/context/AuthContext'
import { easeOutExpo } from '@/lib/motion'

const titles: Record<string, { title: string; subtitle: string }> = {
  '/admin': { title: 'Overview', subtitle: 'Live operations across the deal pipeline' },
  '/admin/deals': { title: 'Deals', subtitle: 'Manage every listing in the feed' },
  '/admin/merchants': { title: 'Merchants', subtitle: 'Partners and affiliate tracking' },
  '/admin/agents': { title: 'AI Agents', subtitle: 'Pipeline automation and run logs' },
  '/admin/sources': { title: 'Sources', subtitle: 'Deal pipeline connectors and credentials' },
  '/admin/users': { title: 'Users', subtitle: 'Members and engagement' },
  '/admin/analytics': { title: 'Analytics', subtitle: 'Performance across deals and merchants' },
  '/admin/notifications': { title: 'Notifications', subtitle: 'Campaigns and delivery logs' },
  '/admin/settings': { title: 'Settings', subtitle: 'Workspace and pipeline configuration' },
  '/admin/products/new': { title: 'Add Product', subtitle: 'Create a new product and deal listing' },
}

export function AdminLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { profile, signOut } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const meta = titles[pathname] ?? { title: 'Console', subtitle: '' }

  const initials = (profile?.fullName || profile?.email || 'A')
    .split(' ')
    .map((p) => p.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase()

  async function handleSignOut() {
    await signOut()
    navigate('/login', { replace: true })
  }

  const [prevPathname, setPrevPathname] = useState(pathname)
  if (pathname !== prevPathname) {
    setPrevPathname(pathname)
    setMobileOpen(false)
  }

  return (
    <div className="relative min-h-[100dvh] bg-bg text-fg">
      {/* Fixed sidebar on desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-hairline bg-bg-soft px-4 py-6 lg:flex">
        <SidebarNavigation />
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden"
            />
            <motion.aside
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ duration: 0.4, ease: easeOutExpo }}
              className="fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-hairline bg-bg-soft px-4 py-6 lg:hidden"
            >
              <SidebarNavigation onNavigate={() => setMobileOpen(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 border-b border-hairline bg-surface/90 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
          <div className="flex items-center justify-between gap-4 px-4 py-4 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Open menu"
                onClick={() => setMobileOpen(true)}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-shell text-fg lg:hidden"
              >
                {mobileOpen ? <X className="h-4 w-4" /> : <List className="h-4 w-4" />}
              </button>
              <div className="flex flex-col">
                <h1 className="text-xl font-semibold tracking-tight text-fg">{meta.title}</h1>
                <span className="hidden text-sm text-fg-muted sm:block">{meta.subtitle}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <div className="hidden w-56 md:block">
                <Input
                  placeholder="Search console"
                  leftIcon={<MagnifyingGlass weight="regular" className="h-4 w-4" />}
                  className="h-9"
                />
              </div>
              <ThemeToggle />
              <span
                className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-accent/15 nums text-sm font-semibold text-accent-deep dark:text-accent"
                title={profile?.fullName ?? profile?.email ?? 'Account'}
              >
                {profile?.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials
                )}
              </span>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-hairline bg-shell text-fg-muted transition-colors hover:text-danger"
              >
                <SignOut weight="regular" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        <div className="px-4 py-6 lg:px-8 lg:py-8">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </div>
      </div>
    </div>
  )
}
