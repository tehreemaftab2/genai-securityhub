import { Link } from 'react-router-dom'
import { ArrowUpRight, Clock3, Radio } from 'lucide-react'
import AlertStatusBadge from '../common/AlertStatusBadge.jsx'
import Badge from '../common/Badge.jsx'
import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import { useActionState } from '../../context/ActionContext.jsx'
import { formatAlertTimestamp } from '../../utils/alerts.js'
import { getCaseAlerts } from '../../utils/cases.js'
import { getChannelIcon } from '../../utils/channelIcons.js'
import { cn } from '../../utils/cn.js'

const RISK_DOT = {
  Critical: 'border-red-400/50 bg-red-500/15 text-red-200',
  High: 'border-orange-400/50 bg-orange-500/15 text-orange-200',
  Medium: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
  Low: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
}

/**
 * Chronological case timeline. Events are sorted oldest → newest and include
 * the timestamp, alert ID, channel, description and risk level required for
 * investigation review.
 */
export default function AttackTimeline({ alert, alerts }) {
  const { getAlertStatus } = useActionState()
  const events = getCaseAlerts(alert, alerts)

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-400/80">
            Chronological reconstruction
          </p>
          <h2 className="mt-1 text-base font-semibold tracking-tight text-white">
            Attack timeline
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Oldest event first. Only alerts from this attacker and victim case
            are shown.
          </p>
        </div>
        <Badge variant="info" dot>
          {events.length} {events.length === 1 ? 'event' : 'events'} · UTC
        </Badge>
      </div>

      <div className="p-5">
        <ol className="relative">
          {events.map((event, index) => {
            const { date, time } = formatAlertTimestamp(event.timestamp)
            const ChannelIcon = getChannelIcon(event.channel)
            const isCurrent = event.id === alert.id
            const isLast = index === events.length - 1

            return (
              <li
                key={event.id}
                className={cn('relative flex gap-4', !isLast && 'pb-5')}
              >
                {!isLast ? (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-4 top-9 w-px bg-gradient-to-b from-cyan-400/30 to-white/[0.04]"
                  />
                ) : null}

                <span
                  className={cn(
                    'relative z-10 mt-1 flex size-8 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-semibold',
                    RISK_DOT[event.risk_level] ?? RISK_DOT.Low,
                  )}
                >
                  {String(index + 1).padStart(2, '0')}
                </span>

                <div
                  className={cn(
                    'min-w-0 flex-1 rounded-xl border p-4 transition-colors duration-150',
                    isCurrent
                      ? 'border-cyan-400/30 bg-cyan-400/[0.05]'
                      : 'border-white/[0.06] bg-white/[0.015] hover:border-white/[0.12]',
                  )}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
                      <Clock3 className="size-3.5 text-slate-500" />
                      {date} · {time}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-cyan-200">
                      {event.id}
                    </span>
                    {isCurrent ? (
                      <Badge variant="brand">Current alert</Badge>
                    ) : (
                      <Link
                        to={`/alerts/${event.id}`}
                        className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 transition-colors hover:text-sky-300"
                      >
                        Open
                        <ArrowUpRight className="size-3" />
                      </Link>
                    )}
                  </div>

                  <p className="mt-2 text-sm font-medium text-slate-100">
                    {event.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {event.summary}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Badge variant="neutral">
                      <ChannelIcon
                        className="size-3 text-slate-500"
                        strokeWidth={1.9}
                      />
                      {event.channel}
                    </Badge>
                    <RiskBadge level={event.risk_level} />
                    <AlertStatusBadge status={getAlertStatus(event)} />
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-600">
                      <Radio className="size-3" />
                      {event.source}
                    </span>
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      </div>
    </Card>
  )
}
