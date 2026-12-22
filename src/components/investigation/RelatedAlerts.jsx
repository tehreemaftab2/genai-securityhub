import { Link } from 'react-router-dom'
import { ArrowRight, GitBranch, ShieldCheck } from 'lucide-react'
import AlertStatusBadge from '../common/AlertStatusBadge.jsx'
import Badge from '../common/Badge.jsx'
import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import { useActionState } from '../../context/ActionContext.jsx'
import { formatAlertTimestamp } from '../../utils/alerts.js'
import { getCaseStats, getRelatedAlerts } from '../../utils/cases.js'
import { getChannelIcon } from '../../utils/channelIcons.js'

/**
 * Related alerts for the current synthetic case. Only alerts sharing both the
 * attacker and victim are listed, so unrelated actors never appear connected.
 */
export default function RelatedAlerts({ alert, alerts }) {
  const { getAlertStatus } = useActionState()
  const related = getRelatedAlerts(alert, alerts)
  const stats = getCaseStats(alert, alerts)

  return (
    <Card className="overflow-hidden">
      <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] p-4">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-400/80">
            Case correlation
          </p>
          <h2 className="mt-1 text-sm font-semibold tracking-tight text-white">
            Related alerts
          </h2>
        </div>
        <Badge variant={related.length ? 'brand' : 'neutral'}>
          {related.length}
        </Badge>
      </div>

      <div className="p-4">
        {related.length > 0 ? (
          <ul className="space-y-2.5">
            {related.map((item) => {
              const ChannelIcon = getChannelIcon(item.channel)
              const { date, time } = formatAlertTimestamp(item.timestamp)

              return (
                <li key={item.id}>
                  <Link
                    to={`/alerts/${item.id}`}
                    className="group block rounded-xl border border-white/[0.07] bg-white/[0.02] p-3 transition-all duration-150 hover:border-cyan-400/30 hover:bg-cyan-400/[0.04]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-mono text-[11px] font-semibold text-cyan-200">
                        {item.id}
                      </span>
                      <RiskBadge level={item.risk_level} />
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-xs font-medium leading-snug text-slate-200">
                      {item.title}
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <ChannelIcon className="size-3" strokeWidth={1.9} />
                        {item.channel}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{date}</span>
                      <span className="font-mono text-slate-600">{time}</span>
                    </div>

                    <div className="mt-2 flex items-center justify-between gap-2">
                      <AlertStatusBadge status={getAlertStatus(item)} />
                      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 transition-colors group-hover:text-cyan-300">
                        Open investigation
                        <ArrowRight className="size-3 transition-transform duration-150 group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <div className="rounded-xl border border-dashed border-white/[0.08] bg-white/[0.015] px-4 py-6 text-center">
            <span className="mx-auto flex size-9 items-center justify-center rounded-full border border-white/[0.07] bg-white/[0.03] text-slate-500">
              <ShieldCheck className="size-4" />
            </span>
            <p className="mt-3 text-xs font-medium text-slate-300">
              No related alerts
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
              This case contains only {alert.id}. Other attackers’ alerts are
              not shown as connected.
            </p>
          </div>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-lg border border-white/[0.06] bg-ink-900/60 px-3 py-2.5 text-[10px] leading-relaxed text-slate-500">
          <GitBranch className="mt-0.5 size-3.5 shrink-0 text-slate-600" />
          <span>
            {related.length > 0
              ? `Grouped from ${stats.count} alerts sharing the same attacker and victim fields in the synthetic dataset.`
              : 'Related alerts require a shared attacker and victim pair; no inference or AI correlation is applied.'}
          </span>
        </div>
      </div>
    </Card>
  )
}
