import { motion } from 'motion/react'
import {
  Tag,
  TrendUp,
  CursorClick,
  CurrencyDollar,
  Robot,
  CheckCircle,
  Warning,
} from '@phosphor-icons/react'
import { getAnalytics, getOverviewStats, getAgents } from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { StatCard } from '@/components/admin/StatCard'
import { AnalyticsChartCard } from '@/components/AnalyticsChartCard'
import { TrendArea, TrendLine } from '@/components/admin/charts'
import { Card, Skeleton } from '@/components/ui'
import { formatCompact, formatPrice, relativeTime } from '@/lib/utils'
import { revealContainer } from '@/lib/motion'

export function OverviewPage() {
  const stats = useAsync(getOverviewStats, [])
  const analytics = useAsync(getAnalytics, [])
  const agents = useAsync(getAgents, [])

  const s = stats.data
  const loadError = stats.error ?? analytics.error ?? agents.error

  return (
    <div className="flex flex-col gap-8">
      {loadError && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          Could not load dashboard data: {loadError.message}
        </p>
      )}
      <motion.div
        variants={revealContainer}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        {stats.loading || !s ? (
          Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-40 rounded-2xl" />
          ))
        ) : (
          <>
            <StatCard
              label="Active deals"
              value={String(s.totalActiveDeals)}
              delta={6}
              icon={<Tag weight="regular" className="h-5 w-5" />}
              hint="Live in the feed"
            />
            <StatCard
              label="Published today"
              value={String(s.dealsPublishedToday)}
              delta={12}
              icon={<TrendUp weight="regular" className="h-5 w-5" />}
              hint="Across all desks"
            />
            <StatCard
              label="Click-through rate"
              value={`${s.clickThroughRate}%`}
              delta={3}
              icon={<CursorClick weight="regular" className="h-5 w-5" />}
              hint="7-day average"
            />
            <StatCard
              label="Revenue estimate"
              value={formatPrice(s.revenueEstimate)}
              delta={9}
              icon={<CurrencyDollar weight="regular" className="h-5 w-5" />}
              hint="Affiliate, trailing 30d"
            />
          </>
        )}
      </motion.div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {analytics.loading || !analytics.data ? (
          <>
            <Skeleton className="h-80 rounded-2xl" />
            <Skeleton className="h-80 rounded-2xl" />
          </>
        ) : (
          <>
            <AnalyticsChartCard
              title="Deal uploads over time"
              subtitle="Verified deals published per day"
              delta={8}
            >
              <TrendArea data={analytics.data.dealUploadsOverTime} color="accent" />
            </AnalyticsChartCard>
            <AnalyticsChartCard
              title="Click performance"
              subtitle="Outbound clicks per day"
              delta={5}
            >
              <TrendLine data={analytics.data.clickPerformance} color="blue" />
            </AnalyticsChartCard>
          </>
        )}
      </div>

      {/* Agent activity */}
      <Card className="p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="flex items-center gap-2 font-serif text-lg text-fg">
            <Robot weight="regular" className="h-5 w-5 text-fg-muted" />
            AI agent activity
          </h3>
          {s && (
            <span className="nums text-sm text-fg-muted">
              {s.activeAgents} of {s.totalAgents} active
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {agents.loading
            ? Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-24 rounded-xl" />
              ))
            : (agents.data ?? []).map((agent) => (
                <div
                  key={agent.id}
                  className="flex flex-col gap-2 rounded-xl border border-hairline bg-bg-soft p-4"
                >
                  <div className="flex items-center gap-1.5">
                    {agent.status === 'error' ? (
                      <Warning weight="fill" className="h-4 w-4 text-danger" />
                    ) : (
                      <CheckCircle
                        weight="fill"
                        className={
                          agent.status === 'active'
                            ? 'h-4 w-4 text-accent'
                            : 'h-4 w-4 text-fg-subtle'
                        }
                      />
                    )}
                    <span className="nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle">
                      {agent.status}
                    </span>
                  </div>
                  <span className="text-sm font-medium text-fg">{agent.type}</span>
                  <span className="nums text-xs text-fg-subtle">
                    {formatCompact(agent.dealsProcessed)} processed
                  </span>
                  <span className="nums text-xs text-fg-subtle">{relativeTime(agent.lastRun)}</span>
                </div>
              ))}
        </div>
      </Card>
    </div>
  )
}
