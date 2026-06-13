import { useState } from 'react'
import { EnvelopeSimple, BellRinging, Clock, PaperPlaneTilt } from '@phosphor-icons/react'
import type { NotificationCampaign } from '@/types'
import { getCampaigns, sendCampaign as apiSendCampaign } from '@/lib/api'
import { useAsync } from '@/hooks/useAsync'
import { Badge, Card, Button, Skeleton } from '@/components/ui'
import { StatCard } from '@/components/admin/StatCard'
import { formatDateTime, formatCompact } from '@/lib/utils'
import type { BadgeTone } from '@/components/ui'

const statusTone: Record<NotificationCampaign['status'], BadgeTone> = {
  sent: 'accent',
  scheduled: 'blue',
  draft: 'neutral',
}

export function NotificationsPage() {
  const campaignsState = useAsync(getCampaigns, [])
  const [campaigns, setCampaigns] = useState<NotificationCampaign[]>([])
  const [sendError, setSendError] = useState<string | null>(null)

  const [prevCampaignsData, setPrevCampaignsData] = useState<NotificationCampaign[] | null>(null)
  if (campaignsState.data && campaignsState.data !== prevCampaignsData) {
    setPrevCampaignsData(campaignsState.data)
    setCampaigns(campaignsState.data)
  }

  const sent = campaigns.filter((c) => c.status === 'sent')
  const scheduled = campaigns.filter((c) => c.status === 'scheduled')
  const totalRecipients = campaigns.reduce((sum, c) => sum + c.recipients, 0)

  function sendDraft(id: string) {
    const snapshot = campaigns
    setSendError(null)
    setCampaigns((prev) =>
      prev.map((c) =>
        c.id === id
          ? { ...c, status: 'sent', scheduledFor: new Date().toISOString() }
          : c,
      ),
    )
    void apiSendCampaign(id).catch((err: Error) => {
      setCampaigns(snapshot)
      setSendError(err.message)
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          label="Campaigns sent"
          value={String(sent.length)}
          icon={<PaperPlaneTilt weight="regular" className="h-5 w-5" />}
        />
        <StatCard
          label="Scheduled"
          value={String(scheduled.length)}
          icon={<Clock weight="regular" className="h-5 w-5" />}
        />
        <StatCard
          label="Total reach"
          value={formatCompact(totalRecipients)}
          icon={<BellRinging weight="regular" className="h-5 w-5" />}
        />
      </div>

      {sendError && (
        <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-danger">
          {sendError}
        </p>
      )}

      <Card flat className="overflow-hidden">
        <div className="border-b border-hairline p-5">
          <h3 className="font-serif text-lg text-fg">Campaigns</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-hairline text-left">
                {['Campaign', 'Channel', 'Audience', 'Recipients', 'Open rate', 'When', ''].map(
                  (h) => (
                    <th
                      key={h}
                      className="px-4 py-3 nums text-[10px] uppercase tracking-[0.14em] text-fg-subtle"
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {campaignsState.loading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="border-b border-hairline">
                    <td colSpan={7} className="px-4 py-3">
                      <Skeleton className="h-8 w-full" />
                    </td>
                  </tr>
                ))
              ) : (
                campaigns.map((c) => (
                  <tr key={c.id} className="border-b border-hairline transition-colors hover:bg-shell">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Badge tone={statusTone[c.status]}>{c.status}</Badge>
                        <span className="text-fg">{c.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5 text-fg-muted">
                        {c.channel === 'email' ? (
                          <EnvelopeSimple weight="regular" className="h-4 w-4" />
                        ) : (
                          <BellRinging weight="regular" className="h-4 w-4" />
                        )}
                        {c.channel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-fg-muted">{c.audience}</td>
                    <td className="px-4 py-3 nums text-fg-muted">
                      {c.recipients > 0 ? formatCompact(c.recipients) : '-'}
                    </td>
                    <td className="px-4 py-3 nums text-fg-muted">
                      {c.openRate > 0 ? `${c.openRate}%` : '-'}
                    </td>
                    <td className="px-4 py-3 nums text-fg-subtle">{formatDateTime(c.scheduledFor)}</td>
                    <td className="px-4 py-3 text-right">
                      {c.status === 'draft' && (
                        <Button size="sm" variant="outline" onClick={() => sendDraft(c.id)}>
                          Send now
                        </Button>
                      )}
                    </td>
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
