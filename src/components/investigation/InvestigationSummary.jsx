import { Link } from 'react-router-dom'
import {
  BadgeCheck,
  CircleHelp,
  Crosshair,
  Fingerprint,
  Link2,
  ListOrdered,
  ShieldAlert,
  Users,
} from 'lucide-react'
import Badge from '../common/Badge.jsx'
import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import { formatAlertTimestamp } from '../../utils/alerts.js'
import {
  getCaseStats,
  getInvestigationNarrative,
  getRelatedAlerts,
  getRelationshipReasons,
  getSequenceSteps,
  getSimulatedConfidence,
} from '../../utils/cases.js'
import { cn } from '../../utils/cn.js'

const TONES = {
  info: 'border-sky-400/20 bg-sky-400/10 text-sky-300',
  warning: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
  critical: 'border-red-400/20 bg-red-400/10 text-red-300',
  success: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
  brand: 'border-cyan-400/20 bg-cyan-400/10 text-cyan-300',
}

function SummaryBlock({ icon: Icon, title, tone = 'info', className, children }) {
  return (
    <section
      className={cn(
        'rounded-xl border border-white/[0.06] bg-white/[0.015] p-4',
        className,
      )}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={cn(
            'flex size-7 shrink-0 items-center justify-center rounded-lg border',
            TONES[tone] ?? TONES.info,
          )}
        >
          <Icon className="size-3.5" strokeWidth={1.9} />
        </span>
        <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-300">
          {title}
        </h3>
      </div>

      <div className="mt-3 text-xs leading-relaxed text-slate-400">
        {children}
      </div>
    </section>
  )
}

/**
 * Configured demonstration assessment for one alert. This component never
 * claims model output; every explanatory sentence is derived directly from the
 * synthetic dataset fields and is labelled as a demo configuration.
 */
export default function InvestigationSummary({ alert, alerts }) {
  const stats = getCaseStats(alert, alerts)
  const related = getRelatedAlerts(alert, alerts)
  const narrative = getInvestigationNarrative(alert, alerts)
  const reasons = getRelationshipReasons(alert, alerts)
  const sequence = getSequenceSteps(alert, alerts)
  const confidence = getSimulatedConfidence(alert)
  const multiEvent = stats.count > 1

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-white/[0.06] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-400/80">
              Configured investigation assessment
            </p>
            <h2 className="mt-1 text-base font-semibold tracking-tight text-white">
              Investigation summary
            </h2>
          </div>
          <Badge variant="warning" dot>
            Demonstration only
          </Badge>
        </div>

        <p className="mt-3 rounded-lg border border-amber-400/15 bg-amber-400/[0.06] px-3 py-2.5 text-[11px] leading-relaxed text-amber-200/80">
          <span className="font-semibold text-amber-200">
            Preconfigured demonstration assessment — not an AI prediction.
          </span>{' '}
          No AI model has analyzed these alerts. Correlations and confidence
          values are manually configured from the synthetic dataset for this
          academic simulation.
        </p>
      </div>

      <div className="grid gap-4 p-5 md:grid-cols-2">
        <SummaryBlock
          icon={ShieldAlert}
          title="What happened?"
          tone="critical"
          className="md:col-span-2"
        >
          <p>{narrative}</p>

          {multiEvent ? (
            <ol className="mt-3 space-y-2">
              {sequence.map((step) => {
                const { date, time } = formatAlertTimestamp(step.timestamp)

                return (
                  <li
                    key={step.alertId}
                    className="flex items-start gap-3 rounded-lg border border-white/[0.06] bg-ink-900/60 p-3"
                  >
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full border border-cyan-400/25 bg-cyan-400/10 font-mono text-[10px] font-semibold text-cyan-200">
                      {String(step.number).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-xs font-medium text-slate-200">
                          {step.stage}
                        </p>
                        <RiskBadge level={step.risk} />
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-slate-500">
                        {step.title}
                      </p>
                      <p className="mt-1 font-mono text-[10px] text-slate-600">
                        {step.alertId} · {step.channel} · {date} · {time}
                      </p>
                    </div>
                  </li>
                )
              })}
            </ol>
          ) : (
            <p className="mt-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] text-slate-500">
              This is a single-event case. No other synthetic alert shares this
              attacker and victim pair.
            </p>
          )}
        </SummaryBlock>

        <SummaryBlock icon={Users} title="Who was targeted?" tone="info">
          <p>
            Targeted victim field:{' '}
            <span className="font-mono text-sky-200">{alert.victim_id}</span>
          </p>
          <p className="mt-1.5">
            {stats.count} synthetic{' '}
            {stats.count === 1 ? 'alert is' : 'alerts are'} associated with this
            victim in the case across{' '}
            {stats.channels.length === 1
              ? stats.channels[0]
              : `${stats.channels.length} channels`}
            .
          </p>
        </SummaryBlock>

        <SummaryBlock icon={Crosshair} title="Which attacker is associated?" tone="critical">
          <p>
            Attacker field:{' '}
            <span className="font-mono text-red-200">{alert.attacker_id}</span>
          </p>
          <p className="mt-1.5">
            Highest case risk:{' '}
            <RiskBadge level={stats.highestRisk} className="ml-1 align-middle" />
          </p>
          <p className="mt-1.5">
            The actor is linked to {stats.channels.join(', ')} in this synthetic
            case.
          </p>
        </SummaryBlock>

        <SummaryBlock icon={Link2} title="Which other alerts are related?" tone="brand">
          {related.length > 0 ? (
            <ul className="space-y-1.5">
              {related.map((item) => (
                <li key={item.id}>
                  <Link
                    to={`/alerts/${item.id}`}
                    className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-ink-900/60 px-2.5 py-2 transition-colors duration-150 hover:border-cyan-400/25 hover:bg-cyan-400/[0.04]"
                  >
                    <span className="min-w-0">
                      <span className="font-mono text-[11px] text-cyan-200">
                        {item.id}
                      </span>
                      <span className="ml-2 text-[11px] text-slate-500">
                        {item.channel}
                      </span>
                    </span>
                    <RiskBadge level={item.risk_level} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p>
              No related alerts. This investigation contains only{' '}
              <span className="font-mono text-slate-300">{alert.id}</span>.
            </p>
          )}
          <p className="mt-2 text-[10px] text-slate-600">
            Grouped by shared attacker and victim fields, not by AI inference.
          </p>
        </SummaryBlock>

        <SummaryBlock icon={CircleHelp} title="Why are these alerts connected?" tone="warning">
          <ul className="space-y-2">
            {reasons.map((reason) => (
              <li key={reason.label} className="flex gap-2">
                <BadgeCheck className="mt-0.5 size-3.5 shrink-0 text-emerald-400" />
                <span>
                  <span className="font-medium text-slate-300">
                    {reason.label}.
                  </span>{' '}
                  {reason.detail}
                </span>
              </li>
            ))}
          </ul>
        </SummaryBlock>

        <SummaryBlock icon={Fingerprint} title="What evidence supports it?" tone="success">
          <p>
            The evidence is field-level and synthetic: shared attacker and
            victim identifiers, ordered timestamps and the reporting source
            trail ({stats.sources.join(' → ')}).
          </p>
          <p className="mt-1.5">
            See the evidence panel for the supporting record detail. No live
            telemetry is involved.
          </p>
        </SummaryBlock>

        <SummaryBlock icon={ListOrdered} title="Simulated confidence" tone="brand">
          {confidence === null ? (
            <p>No simulated confidence value is configured for this record.</p>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-500"
                    style={{ width: `${Math.min(Math.max(confidence, 0), 100)}%` }}
                  />
                </div>
                <span className="font-mono text-sm font-semibold text-cyan-200">
                  {confidence}%
                </span>
              </div>
              <p className="mt-2 text-[10px] leading-relaxed text-slate-600">
                Simulated demonstration score configured for this synthetic
                alert. It is not the result of an AI model or live analysis.
              </p>
            </>
          )}
        </SummaryBlock>
      </div>
    </Card>
  )
}
