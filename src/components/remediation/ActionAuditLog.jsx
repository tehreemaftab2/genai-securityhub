import { Link } from 'react-router-dom'
import { History, ShieldCheck } from 'lucide-react'
import Badge from '../common/Badge.jsx'
import Card from '../common/Card.jsx'
import { formatAlertTimestamp } from '../../utils/alerts.js'
import { cn } from '../../utils/cn.js'

const APPROVAL_VARIANTS = {
  Approved: 'success',
  Declined: 'critical',
  'Auto-Resolved': 'brand',
  'Pending analyst': 'warning',
}

/**
 * Reusable action history table. It renders only records supplied by the
 * caller (the backend audit endpoint) — nothing is pre-seeded or fabricated.
 */
export default function ActionAuditLog({
  entries = [],
  title = 'Action audit log',
  description = 'Simulated remediation decisions stored by the backend audit log.',
  limit,
  emptyHint = 'No remediation actions have been recorded yet. The backend audit log is empty.',
  className,
}) {
  const sorted = [...entries].sort((a, b) =>
    String(b.timestamp ?? '').localeCompare(String(a.timestamp ?? '')),
  )
  const visible = typeof limit === 'number' ? sorted.slice(0, limit) : sorted

  return (
    <Card className={cn('overflow-hidden', className)}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
        <div className="flex items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
            <History className="size-4" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="text-base font-semibold tracking-tight text-white">
              {title}
            </h2>
            <p className="mt-1 text-xs text-slate-500">{description}</p>
          </div>
        </div>
        <Badge variant="neutral">
          {sorted.length} {sorted.length === 1 ? 'entry' : 'entries'}
        </Badge>
      </div>

      {visible.length > 0 ? (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left">
              <caption className="sr-only">
                Simulated remediation actions with alert ID, recommended action,
                action taken, approval status, timestamp and execution result
              </caption>
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.015]">
                  {[
                    'Alert ID',
                    'Recommended action',
                    'Action taken',
                    'Approval status',
                    'Timestamp',
                    'Execution result',
                  ].map((heading) => (
                    <th
                      key={heading}
                      scope="col"
                      className="px-4 py-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500"
                    >
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {visible.map((entry) => {
                  const { date, time } = formatAlertTimestamp(entry.timestamp)

                  return (
                    <tr
                      key={entry.id}
                      className="align-top transition-colors duration-150 hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3">
                        <Link
                          to={`/alerts/${entry.alertId}`}
                          className="font-mono text-[11px] font-semibold text-cyan-200 transition-colors hover:text-cyan-100"
                        >
                          {entry.alertId}
                        </Link>
                        {entry.channel || entry.riskLevel ? (
                          <p className="mt-0.5 text-[10px] text-slate-600">
                            {[entry.channel, entry.riskLevel]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        ) : null}
                      </td>

                      <td className="px-4 py-3 text-xs text-slate-300">
                        {entry.recommendedAction}
                      </td>

                      <td className="px-4 py-3 text-xs text-slate-400">
                        {entry.actionTaken}
                      </td>

                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            APPROVAL_VARIANTS[entry.approvalStatus] ?? 'neutral'
                          }
                          dot
                        >
                          {entry.approvalStatus}
                        </Badge>
                      </td>

                      <td
                        className="px-4 py-3 whitespace-nowrap"
                        title={entry.timestamp}
                      >
                        <p className="text-xs text-slate-400">{date}</p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-600">
                          {time}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <p className="max-w-[280px] text-[11px] leading-relaxed text-slate-500">
                          {entry.result}
                        </p>
                        {entry.actor ? (
                          <p className="mt-1 text-[10px] text-slate-600">
                            Recorded by {entry.actor}
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          <div className="flex flex-col gap-1 border-t border-white/[0.06] px-4 py-3 text-[10px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
            <p className="inline-flex items-center gap-1.5">
              <ShieldCheck className="size-3.5 text-emerald-400/70" />
              Simulated actions only · no real execution
            </p>
            <p className="font-mono uppercase tracking-[0.12em]">
              Newest first · UTC
            </p>
          </div>
        </>
      ) : (
        <div className="flex flex-col items-center px-5 py-10 text-center">
          <span className="flex size-10 items-center justify-center rounded-full border border-white/[0.07] bg-white/[0.03] text-slate-500">
            <History className="size-4" />
          </span>
          <p className="mt-3 text-sm font-medium text-slate-300">
            No recorded actions
          </p>
          <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
            {emptyHint}
          </p>
        </div>
      )}
    </Card>
  )
}
