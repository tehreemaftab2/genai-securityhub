import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowUpRight,
  CheckCircle2,
  ClipboardCheck,
  Info,
  LoaderCircle,
  LockKeyhole,
  TriangleAlert,
  UserCheck,
  Zap,
} from 'lucide-react'
import AlertStatusBadge from '../common/AlertStatusBadge.jsx'
import Badge from '../common/Badge.jsx'
import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import ApprovalPanel from './ApprovalPanel.jsx'
import { useActionState } from '../../context/ActionContext.jsx'
import { getErrorMessage } from '../../services/api.js'
import { formatAlertTimestamp } from '../../utils/alerts.js'
import { getChannelIcon } from '../../utils/channelIcons.js'
import { getRemediationPlan, TIER_META } from '../../utils/remediation.js'
import { cn } from '../../utils/cn.js'

const TIER_STYLES = {
  low: {
    icon: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
    badge: 'success',
    panel: 'border-emerald-400/20 bg-emerald-400/[0.05] text-emerald-200/80',
  },
  medium: {
    icon: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
    badge: 'warning',
    panel: 'border-amber-400/20 bg-amber-400/[0.06] text-amber-200/80',
  },
  high: {
    icon: 'border-red-400/25 bg-red-500/10 text-red-300',
    badge: 'critical',
    panel: 'border-red-400/20 bg-red-500/[0.06] text-red-200/80',
  },
}

const DECISION_TONES = {
  Approved: 'success',
  Declined: 'critical',
  'Auto-Resolved': 'success',
  'Pending analyst': 'warning',
}

function formatRecorded(timestamp) {
  const { date, time } = formatAlertTimestamp(timestamp)
  return `${date} · ${time}`
}

/**
 * Interactive remediation card for a single alert. Every decision is persisted
 * by the backend audit log; nothing is stored in the browser. It implements the
 * three demonstration policies:
 *   Low       — informational + simulated automatic resolution
 *   Medium    — analyst review with no sensitive auto-execution
 *   High/Crit — warning + explicit YES / NO approval
 */
export default function RemediationCard({ alert, onRecorded }) {
  const { getAlertStatus, getActionsForAlert, recordAction } = useActionState()
  const [submitting, setSubmitting] = useState(null)
  const [feedback, setFeedback] = useState(null)

  const plan = getRemediationPlan(alert)
  const tierMeta = TIER_META[plan.tier]
  const tierStyle = TIER_STYLES[plan.tier]
  const status = getAlertStatus(alert)
  const actions = getActionsForAlert(alert.id)
  const decision = actions.find((entry) =>
    ['Approved', 'Declined', 'Auto-Resolved'].includes(entry.approvalStatus),
  )
  const reviewRequested = actions.find(
    (entry) => entry.approvalStatus === 'Pending analyst',
  )
  const ChannelIcon = getChannelIcon(alert.channel)
  const busy = Boolean(submitting)
  const locked = busy || Boolean(decision)

  const submit = async (kind, payload, message) => {
    if (locked) return

    setSubmitting(kind)
    setFeedback(null)

    try {
      await recordAction({ alertId: alert.id, ...payload })
      setFeedback({ tone: 'success', message })
      onRecorded?.()
    } catch (error) {
      setFeedback({ tone: 'error', message: getErrorMessage(error) })
    } finally {
      setSubmitting(null)
    }
  }

  const handleApprove = () =>
    submit(
      'approve',
      {
        recommendedAction: plan.recommendedAction,
        actionTaken: plan.sensitiveAction,
        approvalStatus: 'Approved',
        result: `${plan.outcome} The simulated alert status changed to Blocked (Simulated).`,
        statusOverride: 'Blocked (Simulated)',
      },
      `${plan.sensitiveAction} approved. Alert ${alert.id} is now Blocked (Simulated) and the decision is stored in the backend audit log. No real systems were changed.`,
    )

  const handleDecline = () =>
    submit(
      'decline',
      {
        recommendedAction: plan.recommendedAction,
        actionTaken: 'Action declined by analyst',
        approvalStatus: 'Declined',
        result: `No simulated action was executed. Alert status remains ${status}.`,
      },
      `Simulated action declined for ${alert.id}. No action was executed and the alert status is unchanged. The decline is stored in the backend audit log.`,
    )

  const handleAutoResolve = () =>
    submit(
      'auto',
      {
        recommendedAction: 'Automatic low-risk resolution',
        actionTaken: 'Auto-Resolved',
        approvalStatus: 'Auto-Resolved',
        result:
          'The low-risk simulation set the alert status to Auto-Resolved. No real systems were changed.',
        statusOverride: 'Auto-Resolved',
      },
      `Automatic low-risk resolution simulated. Alert ${alert.id} is now Auto-Resolved and the action is stored in the backend audit log.`,
    )

  const handleReview = () =>
    submit(
      'review',
      {
        recommendedAction: plan.recommendedAction,
        actionTaken: 'Analyst review requested',
        approvalStatus: 'Pending analyst',
        result: `No sensitive action was executed. Alert status remains ${status} pending analyst review.`,
      },
      `Analyst review recorded for ${alert.id}. No sensitive action was executed; the alert remains ${status}.`,
    )

  return (
    <Card className="overflow-hidden">
      <div className="border-b border-white/[0.06] p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <span
              className={cn(
                'flex size-9 shrink-0 items-center justify-center rounded-lg border',
                tierStyle.icon,
              )}
            >
              {plan.tier === 'high' ? (
                <TriangleAlert className="size-4" strokeWidth={1.9} />
              ) : plan.tier === 'medium' ? (
                <ClipboardCheck className="size-4" strokeWidth={1.9} />
              ) : (
                <Info className="size-4" strokeWidth={1.9} />
              )}
            </span>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-cyan-200">
                  {alert.id}
                </span>
                <RiskBadge level={alert.risk_level} />
                <Badge variant={tierStyle.badge}>{tierMeta.label}</Badge>
                <Badge variant="neutral">Simulated</Badge>
              </div>
              <p className="mt-1 text-sm font-medium text-slate-100">
                {alert.title}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-slate-500">
                <span className="inline-flex items-center gap-1">
                  <ChannelIcon className="size-3" strokeWidth={1.9} />
                  {alert.channel}
                </span>
                <span aria-hidden="true">·</span>
                <span>Policy: {tierMeta.policy}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <AlertStatusBadge status={status} />
            <Link
              to={`/alerts/${alert.id}`}
              className="inline-flex items-center gap-0.5 text-[10px] text-slate-500 transition-colors hover:text-cyan-300"
            >
              Open alert
              <ArrowUpRight className="size-3" />
            </Link>
          </div>
        </div>
      </div>

      <div className="space-y-4 p-4 sm:p-5">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
            Recommended actions · proposed / simulated
          </p>
          <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
            {plan.guidance.proposedActions.map((action) => (
              <li
                key={action}
                className="flex items-start gap-2 rounded-lg border border-white/[0.05] bg-white/[0.015] px-2.5 py-2 text-[11px] leading-relaxed text-slate-400"
              >
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-400/80" />
                {action}
              </li>
            ))}
          </ul>
        </div>

        {decision ? (
          <div
            role="status"
            className={cn(
              'rounded-lg border px-3 py-2.5 text-[11px] leading-relaxed',
              decision.approvalStatus === 'Declined'
                ? 'border-red-400/20 bg-red-500/[0.06] text-red-200/80'
                : 'border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200/80',
            )}
          >
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                variant={DECISION_TONES[decision.approvalStatus] ?? 'neutral'}
                dot
              >
                {decision.approvalStatus}
              </Badge>
              <span className="font-mono text-[10px] text-slate-500">
                {formatRecorded(decision.timestamp)}
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-600">
                Audit #{decision.id}
              </span>
            </div>
            <p className="mt-1.5">{decision.result}</p>
            <p className="mt-1 text-[10px] text-slate-500">
              Recommended: {decision.recommendedAction} · Action taken:{' '}
              {decision.actionTaken}
            </p>
          </div>
        ) : (
          <>
            {plan.tier === 'low' ? (
              <div className={cn('rounded-lg border px-3 py-2.5', tierStyle.panel)}>
                <p className="flex items-start gap-2 text-[11px] leading-relaxed">
                  <Info className="mt-0.5 size-3.5 shrink-0" />
                  Low-risk informational recommendation. The simulation may
                  automatically resolve this alert; no containment action is
                  required.
                </p>
                <button
                  type="button"
                  onClick={handleAutoResolve}
                  disabled={busy}
                  className="mt-2.5 inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-emerald-400 px-4 text-sm font-semibold text-emerald-950 transition-colors duration-150 hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting === 'auto' ? (
                    <LoaderCircle className="size-4 animate-spin" strokeWidth={2} />
                  ) : (
                    <Zap className="size-4" strokeWidth={2} />
                  )}
                  {submitting === 'auto'
                    ? 'Recording simulated resolution…'
                    : 'Simulate automatic resolution'}
                </button>
              </div>
            ) : null}

            {plan.tier === 'medium' ? (
              <div className={cn('rounded-lg border px-3 py-2.5', tierStyle.panel)}>
                <p className="flex items-start gap-2 text-[11px] leading-relaxed">
                  <ClipboardCheck className="mt-0.5 size-3.5 shrink-0" />
                  Analyst review is recommended. Sensitive actions are not
                  executed automatically; record the review without changing
                  sensitive state.
                </p>
                <button
                  type="button"
                  onClick={handleReview}
                  disabled={busy || Boolean(reviewRequested)}
                  className="mt-2.5 inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-amber-400/25 bg-amber-400/10 px-4 text-sm font-semibold text-amber-200 transition-colors duration-150 hover:bg-amber-400/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting === 'review' ? (
                    <LoaderCircle className="size-4 animate-spin" strokeWidth={2} />
                  ) : (
                    <UserCheck className="size-4" strokeWidth={2} />
                  )}
                  {submitting === 'review'
                    ? 'Recording review…'
                    : reviewRequested
                      ? 'Analyst review recorded'
                      : 'Record analyst review'}
                </button>
              </div>
            ) : null}

            {plan.tier === 'high' ? (
              <>
                <div className={cn('rounded-lg border px-3 py-2.5', tierStyle.panel)}>
                  <p className="flex items-start gap-2 text-[11px] leading-relaxed">
                    <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
                    <span>
                      <span className="font-semibold">
                        High-impact simulated response.
                      </span>{' '}
                      An analyst must explicitly approve or decline the proposed
                      containment before the simulation records it.
                    </span>
                  </p>
                </div>
                <ApprovalPanel
                  prompt={plan.prompt}
                  onApprove={handleApprove}
                  onDecline={handleDecline}
                  disabled={locked}
                  approveLabel={
                    submitting === 'approve'
                      ? 'Applying simulated action…'
                      : 'YES · Simulate action'
                  }
                  declineLabel={
                    submitting === 'decline' ? 'Recording decline…' : 'NO · Decline'
                  }
                />
              </>
            ) : null}
          </>
        )}

        {feedback ? (
          <p
            role={feedback.tone === 'error' ? 'alert' : 'status'}
            className={cn(
              'rounded-lg border px-3 py-2 text-[11px] leading-relaxed',
              feedback.tone === 'success'
                ? 'border-emerald-400/20 bg-emerald-400/[0.06] text-emerald-200/80'
                : feedback.tone === 'error'
                  ? 'border-red-400/20 bg-red-500/[0.06] text-red-200/80'
                  : 'border-sky-400/20 bg-sky-400/[0.06] text-sky-200/80',
            )}
          >
            {feedback.message}
          </p>
        ) : null}

        <div className="flex items-start gap-2 border-t border-white/[0.06] pt-3 text-[10px] leading-relaxed text-slate-600">
          <LockKeyhole className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Simulation only. No real IP address, network, account, mailbox or
            device is modified. Recommended response:{' '}
            <span className="text-slate-400">{plan.recommendedAction}</span>.
          </span>
        </div>
      </div>
    </Card>
  )
}
