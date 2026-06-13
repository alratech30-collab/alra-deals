import { Users as UsersIcon, BookmarkSimple, Eye } from '@phosphor-icons/react'
import { getUsers } from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { Badge, Card, Skeleton } from '@/components/ui'
import { StatCard } from '@/components/admin/StatCard'
import { formatDate } from '@/lib/utils'

export function UsersPage() {
  const usersState = useAsync(getUsers, [])
  const users = usersState.data ?? []

  const totalSaved = users.reduce((sum, u) => sum + u.savedDeals.length, 0)
  const totalViewed = users.reduce((sum, u) => sum + u.viewedDeals.length, 0)

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Members"
          value={String(users.length)}
          icon={<UsersIcon weight="regular" className="h-5 w-5" />}
        />
        <StatCard
          label="Saved deals"
          value={String(totalSaved)}
          icon={<BookmarkSimple weight="regular" className="h-5 w-5" />}
        />
        <StatCard
          label="Deals viewed"
          value={String(totalViewed)}
          icon={<Eye weight="regular" className="h-5 w-5" />}
        />
      </div>

      <Card flat className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-hairline text-left">
                {['Member', 'Role', 'Preferred', 'Saved', 'Viewed', 'Joined'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {usersState.loading ? (
                Array.from({ length: 4 }).map((_, i) => (
                  <tr key={i} className="border-b border-hairline">
                    <td colSpan={6} className="px-4 py-3">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="border-b border-hairline transition-colors hover:bg-shell">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img
                          src={user.avatar}
                          alt={user.name}
                          className="h-9 w-9 rounded-full object-cover"
                        />
                        <div className="flex flex-col">
                          <span className="text-fg">{user.name}</span>
                          <span className="nums text-xs text-fg-subtle">{user.email}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={user.role === 'admin' ? 'blue' : 'neutral'}>{user.role}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {user.preferredCategories.map((c) => (
                          <Badge key={c} tone="neutral">
                            {c}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 nums text-fg-muted">{user.savedDeals.length}</td>
                    <td className="px-4 py-3 nums text-fg-muted">{user.viewedDeals.length}</td>
                    <td className="px-4 py-3 nums text-fg-subtle">{formatDate(user.joinedAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
