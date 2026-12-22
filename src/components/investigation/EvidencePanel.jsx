import {
  Clock3,
  Database,
  Fingerprint,
  Link2,
  ShieldCheck,
  UserRound,
  UserX,
} from 'lucide-react'
import Badge from '../common/Badge.jsx'
import Card from '../common/Card.jsx'
import {
  formatAlertTimestamp,
} from '../../utils/alerts.js'
import {
  getCaseAlerts,
  getCaseStats,
  getSimulatedConfidence,
} from '../../utils/cases.js'
import { cn } from '../../utils/cn.js'

const ICONS = {
  info: 'border-sky-400/20 bg-sky-400/10 text-sky-300',
  critical: 'border-red-400/20 bg-red-400/10 text-red-300',
  warning: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
  success: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
  brand: 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300',
}

function EvidenceRow({ icon: Icon, tone, label, value, detail }) {
  return (
    <li className="flex gap-3 rounded-lg border border-white/[0.06] bg-white/[0.015] p-3">
      <span
        className={cn(
          'flex size-8 shrink-0 items-center justify-center rounded-lg border',
          ICONS[tone] ?? ICONS.info,
        )}
      >
        <Icon className="size-3.5" strokeWidth={1.9} />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <p className="text-xs font-medium text-slate-200">{label}</p>
          {value ? (
            <p className="font-mono text-[11px] text-slate-400">{value}</p>
          ) : null}
        </div>
        <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
          {detail}
        </p>
      </div>
    </li>
  )
}

/**
 * Evidence supporting the configured relationship. This is strictly a view of
 * synthetic record fields — no live collection or model scoring is claimed.
 */
export default function EvidencePanel({ alert, alerts }) {
  const stats = getCaseStats(alert, alerts)
  const caseAlerts = getCaseAlerts(alert, alerts)
  const multiEvent = stats.count > 1
  const first = formatAlertTimestamp(stats.firstSeen)
  const last = formatAlertTimestamp(stats.lastSeen)

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-400/80">
            Supporting record detail
          </p>
          <h2 className="mt-1 text-base font-semibold tracking-tight text-white">
            Evidence panel
          </h2>
        </div>
        <Badge variant="warning" dot>
          Synthetic evidence
        </Badge>
      </div>

      <div className="space-y-4 p-5">
        <ul className="space-y-2">
          <EvidenceRow
            icon={UserX}
            tone="critical"
            label="Attacker field correlation"
            value={`${alert.attacker_id} · ${stats.count}×`}
            detail={
              multiEvent
                ? `Every alert in this case records ${alert.attacker_id}, establishing a shared actor identifier.`
                : `Only ${alert.id} records ${alert.attacker_id}. No other synthetic alert shares this actor and victim.`
            }
          />
          <EvidenceRow
            icon={UserRound}
            tone="info"
            label="Victim field correlation"
            value={`${alert.victim_id} · ${stats.count}×`}
            detail={`All events in the case target ${alert.victim_id}; unrelated victims are excluded from this investigation.`}
          />
          <EvidenceRow
            icon={Clock3}
            tone="warning"
            label="Temporal proximity"
            value={
              multiEvent
                ? `${stats.durationMinutes} min window`
                : 'Single timestamp'
            }
            detail={
              multiEvent
                ? `Observed from ${first.date} ${first.time} to ${last.date} ${last.time}, in strict chronological order.`
                : `Recorded at ${first.date} ${first.time}. No sequence exists for this single-event case.`
            }
          />
          <EvidenceRow
            icon={Link2}
            tone="brand"
            label="Channel progression"
            value={stats.channels.join(' → ')}
            detail={
              multiEvent
                ? 'The channel order is consistent with a configured multi-stage social-engineering scenario.'
                : 'A single channel is present, so no cross-channel progression is claimed.'
            }
          />
          <EvidenceRow
            icon={Database}
            tone="success"
            label="Reporting source trail"
            value={stats.sources.join(' → ')}
            detail="Source names come directly from the synthetic alert records; no external telemetry was queried."
          />
        </ul>

        <div className="rounded-xl border border-white/[0.06] bg-ink-900/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
              Per-alert source & simulated confidence
            </h3>
            <ShieldCheck className="size-3.5 text-slate-600" />
          </div>

          <ul className="mt-2.5 divide-y divide-white/[0.05]">
            {caseAlerts.map((item) => {
              const { time } = formatAlertTimestamp(item.timestamp)
              const confidence = getSimulatedConfidence(item)

              return (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <Fingerprint className="size-3 text-slate-600" />
                    <span className="font-mono text-[11px] text-slate-300">
                      {item.id}
                    </span>
                    <span className="truncate text-[10px] text-slate-500">
                      {item.source}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-slate-600">
                      {time}
                    </span>
                    {confidence === null ? (
                      <Badge variant="neutral">No demo score</Badge>
                    ) : (
                      <Badge variant="brand">
                        Simulated {confidence}%
                      </Badge>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        </div>

        <p className="text-[10px] leading-relaxed text-slate-600">
          All identities, addresses, messages and sources above are fictional.
          Confidence values are preconfigured demonstration values, not an AI
          assessment.
        </p>
      </div>
    </Card>
  )
}
