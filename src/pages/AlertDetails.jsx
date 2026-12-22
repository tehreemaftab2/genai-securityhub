import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Fingerprint,
  GitBranch,
  Network,
  ShieldAlert,
  ShieldOff,
  Wrench,
} from 'lucide-react'
import AlertStatusBadge from '../components/common/AlertStatusBadge.jsx'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import RiskBadge from '../components/common/RiskBadge.jsx'
import { ErrorState, LoadingState } from '../components/common/AsyncState.jsx'
import AiAnalysisPanel from '../components/ai/AiAnalysisPanel.jsx'
import AiAlertExplanation from '../components/ai/AiAlertExplanation.jsx'
import AttackTimeline from '../components/investigation/AttackTimeline.jsx'
import EvidencePanel from '../components/investigation/EvidencePanel.jsx'
import InvestigationSummary from '../components/investigation/InvestigationSummary.jsx'
import RelatedAlerts from '../components/investigation/RelatedAlerts.jsx'
import ActionAuditLog from '../components/remediation/ActionAuditLog.jsx'
import { useActionState } from '../context/ActionContext.jsx'
import {
  getAlert,
  getAlerts,
  getErrorMessage,
  getRemediationActions,
} from '../services/api.js'
import { formatAlertTimestamp } from '../utils/alerts.js'
import {
  getCaseStats,
  getSimulatedConfidence,
} from '../utils/cases.js'
import { getChannelIcon } from '../utils/channelIcons.js'

const CASE_ALERT_LIMIT = 100
const ACTION_LIMIT = 100

function MetaItem({ label, mono = false, children }) {
  return (
    <div className="min-w-0">
      <dt className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
        {label}
      </dt>
      <dd
        className={
          mono
            ? 'mt-1 break-words font-mono text-[11px] text-slate-200'
            : 'mt-1 text-xs text-slate-200'
        }
      >
        {children}
      </dd>
    </div>
  )
}

function CaseSnapshotCard({ alert, stats }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-white/[0.06] p-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-400/80">
          Synthetic case
        </p>
        <h2 className="mt-1 text-sm font-semibold tracking-tight text-white">
          Case snapshot
        </h2>
      </div>

      <dl className="space-y-3 p-4 text-xs">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-500">Attacker</dt>
          <dd className="font-mono text-red-200">{alert.attacker_id}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-500">Victim</dt>
          <dd className="font-mono text-sky-200">{alert.victim_id}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-500">Alerts in case</dt>
          <dd className="font-mono text-slate-300">{stats.count}</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-500">Channels</dt>
          <dd className="text-right text-slate-300">
            {stats.channels.join(' · ')}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-500">Time window</dt>
          <dd className="font-mono text-slate-300">
            {stats.count > 1 ? `${stats.durationMinutes} min` : 'Single event'}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-slate-500">Highest risk</dt>
          <dd>
            <RiskBadge level={stats.highestRisk} />
          </dd>
        </div>
      </dl>

      <p className="border-t border-white/[0.06] px-4 py-3 text-[10px] leading-relaxed text-slate-600">
        Case membership requires the same attacker and victim fields. No AI
        correlation or live enrichment is applied.
      </p>
    </Card>
  )
}

function GraphIntegrationCard({ alert }) {
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-white/[0.06] p-4">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-400/80">
          Relationship view
        </p>
        <h2 className="mt-1 text-sm font-semibold tracking-tight text-white">
          Threat graph integration
        </h2>
      </div>

      <div className="space-y-3 p-4">
        <p className="text-[11px] leading-relaxed text-slate-500">
          Open the complete threat graph with {alert.id} selected. Its attacker
          and victim entities and both relationship edges are highlighted.
        </p>

        <Button
          to={`/threat-graph?focus=${alert.id}`}
          icon={Network}
          iconRight={ArrowRight}
          className="w-full"
        >
          View in threat graph
        </Button>

        <Button
          variant="secondary"
          to={`/correlation?alert_ids=${alert.id}`}
          icon={GitBranch}
          className="w-full"
        >
          Correlate this alert
        </Button>

        <Link
          to="/threat-graph"
          className="inline-flex items-center gap-1 text-[11px] text-slate-500 transition-colors hover:text-sky-300"
        >
          Return to the complete graph
          <ArrowUpRight className="size-3" />
        </Link>

        <Link
          to="/remediation"
          className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-[11px] text-slate-400 transition-colors hover:border-white/[0.12] hover:text-slate-200"
        >
          <span className="inline-flex items-center gap-1.5">
            <Wrench className="size-3.5" />
            Open remediation audit log
          </span>
          <ArrowRight className="size-3" />
        </Link>
      </div>
    </Card>
  )
}

function MissingAlert({ alertId }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md p-8 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-400">
          <ShieldOff className="size-5" strokeWidth={1.8} />
        </span>
        <p className="mt-5 font-mono text-[11px] tracking-[0.2em] text-sky-400/80">
          Alert not found
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-white">
          {alertId}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          This synthetic alert does not exist in the database.
        </p>
        <Button to="/alerts" icon={ArrowLeft} className="mt-6">
          Back to alerts
        </Button>
      </Card>
    </div>
  )
}

/**
 * Full investigation workspace for a single synthetic alert. The alert, its
 * case peers and the audit history are loaded from the backend API.
 */
export default function AlertDetails() {
  const { alertId } = useParams()
  const { getAlertStatus } = useActionState()
  const [alert, setAlert] = useState(null)
  const [caseAlerts, setCaseAlerts] = useState([])
  const [actions, setActions] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    setLoading(true)
    setError(null)

    const load = async () => {
      const alertData = await getAlert(alertId, { signal })

      const [caseResult, actionResult] = await Promise.all([
        getAlerts(
          {
            attacker_id: alertData.attacker_id,
            victim_id: alertData.victim_id,
            limit: CASE_ALERT_LIMIT,
          },
          { signal },
        ),
        getRemediationActions(
          { alert_id: alertData.alert_id, limit: ACTION_LIMIT },
          { signal },
        ),
      ])

      if (signal.aborted) return

      const caseList = caseResult.data.some(
        (item) => item.id === alertData.id,
      )
        ? caseResult.data
        : [alertData, ...caseResult.data]

      setAlert(alertData)
      setCaseAlerts(caseList)
      setActions(actionResult.data)
    }

    load()
      .catch((err) => {
        if (signal.aborted || err?.name === 'AbortError') return
        setError(err)
        setAlert(null)
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [alertId, reloadKey])

  const stats = useMemo(
    () => (alert ? getCaseStats(alert, caseAlerts) : null),
    [alert, caseAlerts],
  )

  // The audit endpoint returns alert IDs; enrich each entry with the channel
  // and risk level of the matching case alert for a readable table.
  const enrichedActions = useMemo(() => {
    const byId = new Map(caseAlerts.map((item) => [item.id, item]))

    return actions.map((entry) => {
      const match = byId.get(entry.alertId)
      return {
        ...entry,
        channel: match?.channel,
        riskLevel: match?.risk_level,
        actor: entry.actor ?? 'Backend audit log',
      }
    })
  }, [actions, caseAlerts])

  if (loading) {
    return (
      <Card>
        <LoadingState
          label={`Loading alert ${alertId} from the API…`}
          className="py-24"
        />
      </Card>
    )
  }

  if (error) {
    if (error.status === 404) return <MissingAlert alertId={alertId} />

    return (
      <Card>
        <ErrorState
          title="Unable to load this alert"
          error={getErrorMessage(error)}
          onRetry={() => setReloadKey((key) => key + 1)}
          className="py-16"
        />
        <div className="flex justify-center border-t border-white/[0.06] py-4">
          <Button variant="secondary" to="/alerts" icon={ArrowLeft}>
            Back to alerts
          </Button>
        </div>
      </Card>
    )
  }

  if (!alert || !stats) {
    return <MissingAlert alertId={alertId} />
  }

  const status = getAlertStatus(alert)
  const { date, time } = formatAlertTimestamp(alert.timestamp)
  const confidence = getSimulatedConfidence(alert)
  const ChannelIcon = getChannelIcon(alert.channel)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Alert investigation · ${alert.channel}`}
        title={alert.id}
        description={alert.title}
        badge={
          <span className="flex flex-wrap items-center gap-2">
            <RiskBadge level={alert.risk_level} />
            <AlertStatusBadge status={status} dot />
            <Badge variant="warning" dot>
              Synthetic data
            </Badge>
          </span>
        }
        actions={
          <>
            <Button variant="secondary" to="/alerts" icon={ArrowLeft}>
              Back to alerts
            </Button>
            <Button variant="secondary" to="/threat-graph" icon={Network}>
              Full threat graph
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg border border-sky-400/20 bg-sky-400/10 text-sky-300">
              <ShieldAlert className="size-4" strokeWidth={1.9} />
            </span>
            <div>
              <h2 className="text-base font-semibold tracking-tight text-white">
                Alert record
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Source detail loaded from the backend alert API.
              </p>
            </div>
          </div>
          <Badge variant="neutral">
            {stats.relatedCount} related{' '}
            {stats.relatedCount === 1 ? 'alert' : 'alerts'}
          </Badge>
        </div>

        <div className="p-5">
          <dl className="grid gap-x-8 gap-y-5 sm:grid-cols-2 xl:grid-cols-3">
            <MetaItem label="Alert ID">
              <span className="font-mono text-[11px] font-semibold text-cyan-200">
                {alert.id}
              </span>
            </MetaItem>
            <MetaItem label="Alert title">{alert.title}</MetaItem>
            <MetaItem label="Attacker ID">
              <Link
                to={`/entities/${alert.attacker_id}`}
                className="font-mono text-[11px] text-red-200 transition-colors hover:text-red-100"
              >
                {alert.attacker_id}
              </Link>
            </MetaItem>
            <MetaItem label="Victim ID">
              <Link
                to={`/entities/${alert.victim_id}`}
                className="font-mono text-[11px] text-sky-200 transition-colors hover:text-sky-100"
              >
                {alert.victim_id}
              </Link>
            </MetaItem>
            <MetaItem label="Channel">
              <span className="inline-flex items-center gap-1.5">
                <ChannelIcon
                  className="size-3.5 text-slate-500"
                  strokeWidth={1.8}
                />
                {alert.channel}
              </span>
            </MetaItem>
            <MetaItem label="Timestamp" mono>
              {date} · {time}
            </MetaItem>
            <MetaItem label="Risk level">
              <RiskBadge level={alert.risk_level} />
            </MetaItem>
            <MetaItem label="Current status">
              <AlertStatusBadge status={status} dot />
            </MetaItem>
            <MetaItem label="Source information">
              <span className="inline-flex items-center gap-1.5">
                <Fingerprint className="size-3.5 text-slate-500" />
                {alert.source}
              </span>
            </MetaItem>
            <MetaItem label="Simulated confidence" mono>
              {confidence === null
                ? 'Not configured'
                : `${confidence}% · demonstration only`}
            </MetaItem>
            <MetaItem label="Case grouping">
              <span className="inline-flex items-center gap-1.5">
                <GitBranch className="size-3.5 text-slate-500" />
                {alert.attacker_id} → {alert.victim_id}
              </span>
            </MetaItem>
          </dl>

          <div className="mt-5 border-t border-white/[0.06] pt-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
              Alert description
            </p>
            <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-400">
              {alert.summary}
            </p>
          </div>
        </div>
      </Card>

      <AiAlertExplanation alertId={alert.id} />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="min-w-0 space-y-6">
          <InvestigationSummary alert={alert} alerts={caseAlerts} />
          <AttackTimeline alert={alert} alerts={caseAlerts} />
          <EvidencePanel alert={alert} alerts={caseAlerts} />
          <ActionAuditLog
            entries={enrichedActions}
            title="This alert's action history"
            description={`Simulated remediation decisions recorded by the backend for ${alert.id}.`}
            emptyHint={`No action has been recorded for ${alert.id} yet. Approved, declined and automatic decisions appear here once stored by the audit endpoint.`}
          />
        </div>

        <div className="min-w-0 space-y-6">
          <AiAnalysisPanel alertId={alert.id} />
          <RelatedAlerts alert={alert} alerts={caseAlerts} />
          <CaseSnapshotCard alert={alert} stats={stats} />
          <GraphIntegrationCard alert={alert} />
        </div>
      </div>
    </div>
  )
}
