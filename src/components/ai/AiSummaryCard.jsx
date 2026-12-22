import { Link } from 'react-router-dom'
import { Activity, ArrowRight, TriangleAlert } from 'lucide-react'
import Badge from '../common/Badge.jsx'
import Card from '../common/Card.jsx'
import { ErrorState, LoadingState } from '../common/AsyncState.jsx'
import { getErrorMessage } from '../../services/api.js'

function Metric({ label, value, hint, tone = 'text-white' }) {
  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
        {label}
      </p>
      <p className={`mt-1 text-xl font-semibold tracking-tight ${tone}`}>
        {value}
      </p>
      {hint ? <p className="mt-0.5 text-[10px] text-slate-500">{hint}</p> : null}
    </div>
  )
}

/**
 * Dashboard summary of the persisted explainable-AI analysis.
 */
export default function AiSummaryCard({ summary, loading, error, onRetry }) {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
            <Activity className="size-4" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-white">
              AI-assisted analysis
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Explainable incident clustering, risk scoring and anomaly flags
              over synthetic alerts.
            </p>
          </div>
        </div>
        <Badge variant="brand" dot>
          Explainable
        </Badge>
      </div>

      {error ? (
        <ErrorState
          title="AI summary unavailable"
          error={getErrorMessage(error)}
          onRetry={onRetry}
          className="py-8"
        />
      ) : loading || !summary ? (
        <LoadingState label="Loading AI analysis summary…" />
      ) : (
        <>
          <div className="grid gap-3 p-5 sm:grid-cols-2 xl:grid-cols-4">
            <Metric
              label="Incidents"
              value={summary.total_incidents}
              hint={`${summary.total_alerts_analyzed} alerts analysed`}
            />
            <Metric
              label="High-risk incidents"
              value={summary.high_risk_incidents}
              hint={`${summary.critical_incidents} critical · ${summary.high_incidents} high`}
              tone="text-orange-200"
            />
            <Metric
              label="Anomalies flagged"
              value={summary.anomalies_flagged}
              hint="Fixed-seed detector"
              tone="text-amber-200"
            />
            <Metric
              label="Average risk score"
              value={`${summary.average_risk_score}`}
              hint="0–100, AI-assisted"
              tone="text-cyan-200"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] px-5 py-3">
            <p className="text-[10px] leading-relaxed text-slate-600">
              AI-assisted analysis · {summary.analysis_version}. Decision
              support only; no automated response is executed.
            </p>
            <Link
              to="/investigations"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-300 transition-colors hover:text-sky-200"
            >
              <TriangleAlert className="size-3.5" />
              Review incidents
              <ArrowRight className="size-3.5" />
            </Link>
          </div>
        </>
      )}
    </Card>
  )
}
