import { NavLink, Link } from 'react-router-dom'
import {
  SquaresFour,
  Tag,
  Storefront,
  Robot,
  Plugs,
  Users,
  ChartLineUp,
  BellRinging,
  Gear,
  ArrowLeft,
  Folder,
  Package,
  type Icon,
} from '@phosphor-icons/react'
import { cn } from '@/lib/utils'

interface NavItem {
  to: string
  label: string
  icon: Icon
  end?: boolean
}

const items: NavItem[] = [
  { to: '/admin', label: 'Overview', icon: SquaresFour, end: true },
  { to: '/admin/deals', label: 'Deals', icon: Tag },
  { to: '/admin/categories', label: 'Categories', icon: Folder },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/merchants', label: 'Merchants', icon: Storefront },
  { to: '/admin/agents', label: 'AI Agents', icon: Robot },
  { to: '/admin/sources', label: 'Sources', icon: Plugs },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/analytics', label: 'Analytics', icon: ChartLineUp },
  { to: '/admin/notifications', label: 'Notifications', icon: BellRinging },
  { to: '/admin/settings', label: 'Settings', icon: Gear },
]

export function SidebarNavigation({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <Link to="/admin" className="flex items-center gap-2 px-3 py-1">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-black">
          <span className="text-lg font-bold">A</span>
        </span>
        <div className="flex flex-col leading-tight">
          <span className="text-base font-semibold text-fg">Alra Deals</span>
          <span className="text-[10px] font-medium uppercase tracking-[0.12em] text-fg-subtle">
            Console
          </span>
        </div>
      </Link>

      <nav className="mt-6 flex flex-1 flex-col gap-1">
        {items.map((item) => {
          const Glyph = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors',
                  isActive
                    ? 'bg-shell text-fg'
                    : 'text-fg-muted hover:bg-shell hover:text-fg',
                )
              }
            >
              {({ isActive }) => (
                <>
                  <Glyph
                    weight={isActive ? 'fill' : 'regular'}
                    className={cn('h-5 w-5', isActive && 'text-accent')}
                  />
                  {item.label}
                </>
              )}
            </NavLink>
          )
        })}
      </nav>

      <Link
        to="/"
        onClick={onNavigate}
        className="mt-4 flex items-center gap-2 rounded-xl border border-hairline px-3 py-2.5 text-sm text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft weight="regular" className="h-4 w-4" />
        Back to site
      </Link>
    </div>
  )
}
