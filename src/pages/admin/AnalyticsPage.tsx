import { getAnalytics } from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { AnalyticsChartCard } from '@/components/AnalyticsChartCard'
import { TrendArea, TrendLine, MetricBar } from '@/components/admin/charts'
import { Card, Skeleton, Badge } from '@/components/ui'
import { formatCompact } from '@/lib/utils'

export function AnalyticsPage() {
  const { data, loading } = useAsync(getAnalytics, [])

  if (loading || !data) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-80 rounded-2xl" />
        ))}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AnalyticsChartCard
          title="Click-through rate"
          subtitle="Outbound clicks per day"
          value={`${data.clickThroughRate}%`}
          delta={4}
        >
          <TrendArea data={data.clickPerformance} color="accent" />
        </AnalyticsChartCard>
        <AnalyticsChartCard
          title="Conversion rate"
          subtitle="Verified purchases per click"
          value={`${data.conversionRate}%`}
          delta={2}
        >
          <TrendLine data={data.conversionOverTime} color="blue" />
        </AnalyticsChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <AnalyticsChartCard title="Revenue per merchant" subtitle="Trailing 30 days" delta={9}>
          <MetricBar data={data.revenuePerMerchant} layout="vertical" valuePrefix="$" />
        </AnalyticsChartCard>
        <AnalyticsChartCard
          title="User engagement"
          subtitle="Daily active sessions"
          value={formatCompact(data.activeUsers)}
          delta={6}
        >
          <TrendArea data={data.userEngagement} color="blue" />
        </AnalyticsChartCard>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <h3 className="mb-4 font-serif text-lg text-fg">Top performing deals</h3>
          <div className="flex flex-col gap-2">
            {data.topPerformingDeals.map((deal, i) => (
              <div
                key={deal.dealId}
                className="flex items-center gap-4 rounded-xl border border-hairline bg-bg-soft px-4 py-3"
              >
                <span className="nums w-6 text-center text-sm font-semibold text-fg-subtle">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-fg">{deal.title}</span>
                <Badge tone="accent" mono>
                  {deal.score.toFixed(1)}
                </Badge>
                <span className="nums w-20 text-right text-sm text-fg-muted">
                  {formatCompact(deal.clicks)}
                </span>
              </div>
            ))}
          </div>
        </Card>

        <AnalyticsChartCard title="Deals by category" subtitle="Active listing mix">
          <MetricBar data={data.categoryBreakdown} layout="horizontal" color="accent" />
        </AnalyticsChartCard>
      </div>
    </div>
  )
}
