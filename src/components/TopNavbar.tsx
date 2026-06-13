import { useState, useEffect } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { List, X, MagnifyingGlass, SquaresFour, SignOut, CaretDown } from '@phosphor-icons/react'
import { ThemeToggle } from '@/components/ui'
import { useAuth } from '@/context/AuthContext'
import { cn } from '@/lib/utils'
import { easeOutExpo } from '@/lib/motion'
import { getCategories } from '@/lib/api'
import type { CategoryNode } from '@/types'

const baseLinks = [
  { to: '/', label: 'Home' },
  { to: '/search', label: 'Browse' },
]

function Wordmark() {
  return (
    <Link to="/" className="flex items-center gap-2">
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-black">
        <span className="text-base font-bold">A</span>
      </span>
      <span className="text-lg font-semibold tracking-tight text-fg">Alra Deals</span>
    </Link>
  )
}

/** Solid, clean top bar for the public site. */
export function TopNavbar() {
  const [open, setOpen] = useState(false)
  const [categories, setCategories] = useState<CategoryNode[]>([])
  const [activeParent, setActiveParent] = useState<CategoryNode | null>(null)
  const [showDropdown, setShowDropdown] = useState(false)
  const [showMobileCats, setShowMobileCats] = useState(false)

  const location = useLocation()
  const navigate = useNavigate()
  const { session, profile, signOut } = useAuth()

  const links = session ? [...baseLinks, { to: '/profile', label: 'Profile' }] : baseLinks
  const initial = (profile?.fullName || profile?.email || 'A').charAt(0).toUpperCase()

  useEffect(() => {
    getCategories(false)
      .then((data) => {
        setCategories(data)
        if (data.length > 0) {
          setActiveParent(data[0])
        }
      })
      .catch(console.error)
  }, [])

  async function handleSignOut() {
    setOpen(false)
    await signOut()
    navigate('/', { replace: true })
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-hairline bg-surface/95 backdrop-blur supports-[backdrop-filter]:bg-surface/80">
      <nav className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4">
        <Wordmark />

        <div className="hidden items-center gap-1 md:flex">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                cn(
                  'rounded-lg px-3.5 py-2 text-sm font-medium transition-colors',
                  isActive ? 'bg-surface-2 text-fg' : 'text-fg-muted hover:bg-shell hover:text-fg',
                )
              }
              end={link.to === '/'}
            >
              {link.label}
            </NavLink>
          ))}

          {/* Premium Categories Mega Menu */}
          <div
            className="relative"
            onMouseEnter={() => setShowDropdown(true)}
            onMouseLeave={() => setShowDropdown(false)}
          >
            <button
              type="button"
              className={cn(
                'flex items-center gap-1 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors text-fg-muted hover:bg-shell hover:text-fg',
                showDropdown && 'bg-shell text-fg',
              )}
            >
              Categories
              <CaretDown
                weight="bold"
                className={cn('h-3 w-3 transition-transform duration-200', showDropdown && 'rotate-180')}
              />
            </button>

            <AnimatePresence>
              {showDropdown && categories.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 8, scale: 0.96 }}
                  transition={{ duration: 0.22, ease: easeOutExpo }}
                  style={{ transformOrigin: 'top left' }}
                  className="absolute left-0 mt-1 flex w-[580px] rounded-xl border border-hairline bg-surface p-2 shadow-xl"
                >
                  {/* Left Column: Parent Categories */}
                  <div className="w-1/2 max-h-[360px] overflow-y-auto pr-1 border-r border-hairline scrollbar-thin">
                    {categories.map((cat) => (
                      <button
                        key={cat.id}
                        onMouseEnter={() => setActiveParent(cat)}
                        onClick={() => {
                          setShowDropdown(false)
                          navigate(`/category/${cat.slug}`)
                        }}
                        className={cn(
                          'w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors flex items-center justify-between',
                          activeParent?.id === cat.id
                            ? 'bg-accent/10 text-accent-deep dark:text-accent'
                            : 'text-fg-muted hover:bg-shell hover:text-fg',
                        )}
                      >
                        <span>{cat.name}</span>
                        {cat.children && cat.children.length > 0 && (
                          <span className="text-[10px] bg-fg-muted/15 px-1.5 py-0.5 rounded-full text-fg-muted">
                            {cat.children.length}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>

                  {/* Right Column: Subcategories */}
                  <div className="w-1/2 max-h-[360px] overflow-y-auto pl-3 py-2 scrollbar-thin">
                    {activeParent ? (
                      <div>
                        <Link
                          to={`/category/${activeParent.slug}`}
                          onClick={() => setShowDropdown(false)}
                          className="block text-xs font-semibold uppercase tracking-wider text-accent-deep dark:text-accent hover:underline mb-3"
                        >
                          All {activeParent.name} →
                        </Link>
                        <div className="flex flex-col gap-1">
                          {activeParent.children && activeParent.children.length > 0 ? (
                            activeParent.children.map((sub) => (
                              <Link
                                key={sub.id}
                                to={`/category/${activeParent.slug}/${sub.slug}`}
                                onClick={() => setShowDropdown(false)}
                                className="block rounded-md px-2 py-1.5 text-sm text-fg hover:bg-shell hover:text-accent transition-colors"
                              >
                                {sub.name}
                              </Link>
                            ))
                          ) : (
                            <span className="text-xs text-fg-muted italic">No subcategories</span>
                          )}
                        </div>
                      </div>
                    ) : (
                      <span className="text-xs text-fg-muted italic">Select a category</span>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/search"
            aria-label="Search deals"
            className="hidden h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-fg-muted transition-colors hover:text-fg sm:flex"
          >
            <MagnifyingGlass weight="regular" className="h-4 w-4" />
          </Link>
          <ThemeToggle />
          {session ? (
            <>
              {profile?.role === 'admin' && (
                <Link
                  to="/admin"
                  aria-label="Admin dashboard"
                  className="hidden h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-fg-muted transition-colors hover:text-fg sm:flex"
                >
                  <SquaresFour weight="regular" className="h-4 w-4" />
                </Link>
              )}
              <Link
                to="/profile"
                aria-label="Your profile"
                className="hidden h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-accent/15 text-sm font-semibold text-accent-deep dark:text-accent sm:flex"
              >
                {profile?.avatarUrl ? (
                  <img src={profile.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  initial
                )}
              </Link>
              <button
                type="button"
                onClick={handleSignOut}
                aria-label="Sign out"
                className="hidden h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-fg-muted transition-colors hover:text-danger sm:flex"
              >
                <SignOut weight="regular" className="h-4 w-4" />
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="hidden items-center gap-1.5 rounded-lg bg-fg px-4 py-2 text-sm font-semibold text-bg transition-opacity hover:opacity-90 sm:flex"
            >
              Sign in
            </Link>
          )}
          <button
            type="button"
            aria-label="Toggle menu"
            onClick={() => setOpen((v) => !v)}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-hairline bg-surface text-fg md:hidden"
          >
            {open ? <X weight="bold" className="h-4 w-4" /> : <List weight="bold" className="h-4 w-4" />}
          </button>
        </div>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25, ease: easeOutExpo }}
            className="overflow-hidden border-t border-hairline bg-surface md:hidden"
          >
            <div className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-3">
              {(session && profile?.role === 'admin'
                ? [...links, { to: '/admin', label: 'Admin dashboard' }]
                : links
              ).map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  onClick={() => setOpen(false)}
                  className={cn(
                    'block rounded-lg px-4 py-3 text-sm font-medium transition-colors',
                    location.pathname === link.to
                      ? 'bg-surface-2 text-fg'
                      : 'text-fg-muted hover:bg-shell hover:text-fg',
                  )}
                >
                  {link.label}
                </Link>
              ))}

              {/* Mobile Categories Accordion */}
              <div className="border-b border-hairline/50 py-1">
                <button
                  type="button"
                  onClick={() => setShowMobileCats((v) => !v)}
                  className="flex w-full items-center justify-between px-4 py-3 text-sm font-medium text-fg-muted hover:bg-shell"
                >
                  <span>Categories</span>
                  <CaretDown
                    weight="bold"
                    className={cn('h-4 w-4 transition-transform', showMobileCats && 'rotate-180')}
                  />
                </button>
                <AnimatePresence>
                  {showMobileCats && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="overflow-hidden pl-4 pr-2 flex flex-col gap-1.5 bg-shell/30 rounded-lg mt-1 py-2"
                    >
                      {categories.map((cat) => (
                        <div key={cat.id} className="py-1">
                          <Link
                            to={`/category/${cat.slug}`}
                            onClick={() => setOpen(false)}
                            className="block text-sm font-medium text-fg hover:text-accent"
                          >
                            {cat.name}
                          </Link>
                          {cat.children && cat.children.length > 0 && (
                            <div className="pl-3 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                              {cat.children.map((sub) => (
                                <Link
                                  key={sub.id}
                                  to={`/category/${cat.slug}/${sub.slug}`}
                                  onClick={() => setOpen(false)}
                                  className="text-xs text-fg-muted hover:text-fg"
                                >
                                  {sub.name}
                                </Link>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {session ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex items-center gap-2 rounded-lg px-4 py-3 text-left text-sm font-medium text-fg-muted transition-colors hover:bg-shell hover:text-danger"
                >
                  <SignOut weight="regular" className="h-4 w-4" />
                  Sign out
                </button>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="block rounded-lg px-4 py-3 text-sm font-medium text-fg-muted transition-colors hover:bg-shell hover:text-fg"
                >
                  Sign in
                </Link>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
