import { useEffect, useState } from 'react'
import { ArrowRight, GitBranch, Sparkles } from 'lucide-react'
import AlertStatusBadge from '../common/AlertStatusBadge.jsx'
import Badge from '../common/Badge.jsx'
import Button from '../common/Button.jsx'
import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import { ErrorState, LoadingState } from '../common/AsyncState.jsx'
import { getAiAlertAnalysis, getErrorMessage } from '../../services/api.js'

const SCORE_VARIANTS = [
  [80, 'critical'],
  [60, 'orange'],
  [40, 'warning'],
  [0, 'success'],
]

function scoreVariant(score) {
  return SCORE_VARIANTS.find(([threshold]) => score >= threshold)?.[1] ?? 'neutral'
}

function factorWidth(impact) {
  return `${Math.min(100, Math.max(4, (impact / 45) * 100))}%`
}

/**
 * Alert Details AI panel. Loads the explainable score, contributing factors,
 * anomaly result and incident link for one alert.
 */
export default function AiAnalysisPanel({ alertId }) {
  const [analysis, setAnalysis] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller

    setLoading(true)
    setError(null)

    getAiAlertAnalysis(alertId, { signal })
      .then((result) => {
        if (!signal.aborted) setAnalysis(result)
      })
      .catch((err) => {
        if (signal.aborted || err?.name === 'AbortError') return
        setError(err)
        setAnalysis(null)
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [alertId, reloadKey])

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-4">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
            <Sparkles className="size-4" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-white">
              AI Analysis
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Explainable score and anomaly evidence for this alert.
            </p>
          </div>
        </div>
        <Badge variant="brand">AI-assisted analysis</Badge>
      </div>

      {loading ? (
        <LoadingState label="Loading AI analysis…" />
      ) : error ? (
        <ErrorState
          title="AI analysis unavailable"
          error={getErrorMessage(error)}
          onRetry={() => setReloadKey((key) => key + 1)}
          className="py-8"
        />
      ) : !analysis ? (
        <ErrorState title="No AI analysis returned" className="py-8" />
      ) : (
        <div className="space-y-4 p-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                AI-assisted risk score
              </p>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-3xl font-semibold tracking-tight text-white">
                  {analysis.ai_score}
                </span>
                <span className="text-xs text-slate-500">/ 100</span>
                <Badge variant={scoreVariant(analysis.ai_score)} dot>
                  {analysis.score_band}
                </Badge>
              </div>
            </div>
            <div className="text-right">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                Alert severity
              </p>
              <div className="mt-1 flex items-center justify-end gap-2">
                <RiskBadge level={analysis.risk_level} />
                <AlertStatusBadge status={analysis.status} dot />
              </div>
            </div>
          </div>

          <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-400"
              style={{ width: `${analysis.ai_score}%` }}
            />
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-slate-300">
                Anomaly detector
              </p>
              <Badge
                variant={analysis.anomaly.is_anomaly ? 'critical' : 'success'}
                dot
              >
                {analysis.anomaly.is_anomaly ? 'Anomaly flagged' : 'Within range'}
              </Badge>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
              {analysis.anomaly.reason ||
                'No statistically unusual feature combination was found for this alert.'}
            </p>
            <p className="mt-1 font-mono text-[10px] text-slate-600">
              {analysis.anomaly.method} · score{' '}
              {analysis.anomaly.score.toFixed(3)}
            </p>
          </div>

          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
              Top contributing factors
            </p>
            <ul className="mt-2 space-y-2.5">
              {analysis.factors.map((factor) => (
                <li key={factor.key}>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] text-slate-300">
                      {factor.label}
                    </p>
                    <span className="font-mono text-[10px] text-cyan-200">
                      +{factor.impact}
                    </span>
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className="h-full rounded-full bg-cyan-400/70"
                      style={{ width: factorWidth(factor.impact) }}
                    />
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-slate-600">
                    {factor.detail}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">
                Incident{' '}
                <span className="font-mono text-cyan-200">
                  {analysis.incident_id}
                </span>
              </p>
              <RiskBadge level={analysis.incident_combined_risk} />
            </div>
            <p className="mt-1 text-[10px] text-slate-500">
              Combined incident score {analysis.incident_risk_score}/100.
            </p>
            <Button
              variant="secondary"
              size="sm"
              to={`/investigations?incident=${analysis.incident_id}`}
              icon={GitBranch}
              iconRight={ArrowRight}
              className="mt-3 w-full"
            >
              Open incident
            </Button>
          </div>

          <p className="text-[10px] leading-relaxed text-slate-600">
            {analysis.explanation}
          </p>
        </div>
      )}
    </Card>
  )
}
