import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  GitBranch,
  LoaderCircle,
  Play,
  ShieldAlert,
  TriangleAlert,
  X,
} from 'lucide-react'
import AlertStatusBadge from '../components/common/AlertStatusBadge.jsx'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import RiskBadge from '../components/common/RiskBadge.jsx'
import { ErrorState } from '../components/common/AsyncState.jsx'
import {
  correlateAlerts,
  getErrorMessage,
} from '../services/api.js'
import { formatAlertTimestamp } from '../utils/alerts.js'
import { getChannelIcon } from '../utils/channelIcons.js'

const ALERT_ID_PATTERN = /^ALT-\d{4,}$/i
const EXAMPLE_IDS = ['ALT-1001', 'ALT-1002', 'ALT-1003']

function parseAlertIds(raw) {
  return [
    ...new Set(
      raw
        .split(/[\s,]+/)
        .map((value) => value.trim().toUpperCase())
        .filter(Boolean),
    ),
  ]
}

/**
 * Deterministic correlation workspace.
 *
 * Sends alert IDs to `POST /api/correlate` and displays the field-based match
 * result. There is no AI or machine learning in this baseline; the backend
 * returns `DETERMINISTIC_DEMO`.
 */
export default function Correlation() {
  const [searchParams] = useSearchParams()
  const paramIds =
    searchParams.get('alert_ids') ?? searchParams.get('focus') ?? ''

  const [input, setInput] = useState(paramIds)
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [submittedIds, setSubmittedIds] = useState([])

  useEffect(() => {
    if (paramIds) setInput(paramIds)
  }, [paramIds])

  const previewIds = useMemo(() => parseAlertIds(input), [input])

  const handleSubmit = async (event) => {
    event.preventDefault()

    // Guard against duplicate in-flight submissions (double clicks / Enter).
    if (submitting) return

    const ids = parseAlertIds(input)

    if (ids.length === 0) {
      setError('Enter at least one alert ID, for example ALT-1001.')
      setResult(null)
      return
    }

    const invalid = ids.filter((id) => !ALERT_ID_PATTERN.test(id))
    if (invalid.length > 0) {
      setError(
        `Invalid alert ID${invalid.length === 1 ? '' : 's'}: ${invalid.join(
          ', ',
        )}. Use the ALT-#### format.`,
      )
      setResult(null)
      return
    }

    setSubmitting(true)
    setError(null)

    try {
      const data = await correlateAlerts(ids)
      setResult(data)
      setSubmittedIds(ids)
    } catch (err) {
      setResult(null)
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  const related = result?.evidence ?? []

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Deterministic correlation"
        title="Correlation"
        description="Submit one or more synthetic alert IDs to find every alert that shares both the same attacker and victim. This baseline uses field-based rules only — no AI or machine learning."
        badge={
          <Badge variant="brand" dot>
            DETERMINISTIC_DEMO
          </Badge>
        }
        actions={
          <Button variant="secondary" to="/alerts" icon={ShieldAlert}>
            Back to alerts
          </Button>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex items-start gap-3 border-b border-white/[0.06] p-5">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
            <GitBranch className="size-4" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Correlate alert IDs
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Separate multiple IDs with commas or spaces. Results come directly
              from <code className="text-slate-400">POST /api/correlate</code>.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 p-5">
          <label
            htmlFor="correlation-ids"
            className="block font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500"
          >
            Alert IDs
          </label>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <input
                id="correlation-ids"
                type="text"
                value={input}
                onChange={(event) => {
                  setInput(event.target.value)
                  if (error) setError(null)
                }}
                placeholder="ALT-1001, ALT-1002"
                autoComplete="off"
                spellCheck={false}
                className="h-10 w-full rounded-lg border border-white/[0.07] bg-white/[0.03] px-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 transition-colors hover:border-white/[0.12] focus:border-sky-400/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-sky-400/10"
              />
              {input ? (
                <button
                  type="button"
                  onClick={() => {
                    setInput('')
                    setError(null)
                  }}
                  aria-label="Clear alert IDs"
                  className="absolute right-2 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
                >
                  <X className="size-3" />
                </button>
              ) : null}
            </div>

            <Button
              type="submit"
              icon={submitting ? LoaderCircle : Play}
              disabled={submitting}
              className={submitting ? '[&_svg]:animate-spin' : undefined}
            >
              {submitting ? 'Correlating…' : 'Run correlation'}
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] text-slate-600">Examples:</span>
            {EXAMPLE_IDS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setInput(id)
                  setError(null)
                }}
                className="rounded-full border border-white/[0.07] bg-white/[0.02] px-2.5 py-1 font-mono text-[10px] text-slate-400 transition-colors hover:border-cyan-400/30 hover:text-cyan-200"
              >
                {id}
              </button>
            ))}
            {previewIds.length > 0 ? (
              <span className="ml-auto font-mono text-[10px] text-slate-600">
                {previewIds.length}{' '}
                {previewIds.length === 1 ? 'ID' : 'IDs'} ready
              </span>
            ) : null}
          </div>
        </form>
      </Card>

      {error ? (
        <Card className="border-red-400/20 bg-red-500/[0.04]">
          <ErrorState
            title="Correlation failed"
            error={error}
            className="py-10"
          />
        </Card>
      ) : null}

      {submitting ? (
        <Card>
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <LoaderCircle className="size-5 animate-spin text-sky-400" />
            <p className="text-xs text-slate-500">
              Correlating {submittedIds.length || previewIds.length}{' '}
              alert{previewIds.length === 1 ? '' : 's'} on the backend…
            </p>
          </div>
        </Card>
      ) : result ? (
        <>
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-sky-400/80">
                  Correlation result
                </p>
                <h2 className="mt-1 text-sm font-semibold text-white">
                  Shared attacker and victim case
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="brand">
                  {result.correlation_method}
                </Badge>
                <Badge variant="success">
                  {Math.round((result.confidence_score ?? 0) * 100)}% confidence
                </Badge>
              </div>
            </div>

            <div className="grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                  Attacker
                </p>
                <Link
                  to={`/entities/${result.attacker_id}`}
                  className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-red-200 transition-colors hover:text-red-100"
                >
                  {result.attacker_id}
                </Link>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                  Victim
                </p>
                <Link
                  to={`/entities/${result.victim_id}`}
                  className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-sky-200 transition-colors hover:text-sky-100"
                >
                  {result.victim_id}
                </Link>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                  Related alerts
                </p>
                <p className="mt-1 font-mono text-xs text-slate-300">
                  {result.related_alert_ids.length}
                </p>
              </div>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                  Input alerts
                </p>
                <p className="mt-1 font-mono text-xs text-slate-300">
                  {submittedIds.join(', ')}
                </p>
              </div>
            </div>

            <div className="border-t border-white/[0.06] p-5">
              <p className="text-sm leading-relaxed text-slate-400">
                {result.relationship_explanation}
              </p>

              {result.related_alert_ids.length === 0 ? (
                <p className="mt-3 inline-flex items-center gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 text-[11px] text-amber-200/80">
                  <TriangleAlert className="size-3.5" />
                  No additional alert shares both fields with the submitted
                  IDs.
                </p>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-slate-600">
                    Related IDs:
                  </span>
                  {result.related_alert_ids.map((id) => (
                    <Link
                      key={id}
                      to={`/alerts/${id}`}
                      className="rounded-full border border-cyan-400/20 bg-cyan-400/10 px-2.5 py-1 font-mono text-[10px] text-cyan-200 transition-colors hover:border-cyan-400/40 hover:text-cyan-100"
                    >
                      {id}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
              <div>
                <h2 className="text-sm font-semibold text-white">Evidence</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Every alert in the matched case, including the submitted IDs.
                </p>
              </div>
              <Badge variant="neutral">
                {related.length} {related.length === 1 ? 'alert' : 'alerts'}
              </Badge>
            </div>

            {related.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] border-collapse text-left">
                  <caption className="sr-only">
                    Correlated evidence alerts with channel, risk, status and
                    timestamp
                  </caption>
                  <thead>
                    <tr className="border-b border-white/[0.06] bg-white/[0.015]">
                      {[
                        'Alert ID',
                        'Description',
                        'Channel',
                        'Risk',
                        'Timestamp',
                        'Status',
                        '',
                      ].map((heading, index) => (
                        <th
                          key={heading || `action-${index}`}
                          scope="col"
                          className="px-4 py-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500"
                        >
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05]">
                    {related.map((item) => {
                      const ChannelIcon = getChannelIcon(item.channel)
                      const { date, time } = formatAlertTimestamp(
                        item.timestamp,
                      )

                      return (
                        <tr
                          key={item.alert_id}
                          className="transition-colors duration-150 hover:bg-white/[0.02]"
                        >
                          <td className="px-4 py-3.5">
                            <Link
                              to={`/alerts/${item.alert_id}`}
                              className="font-mono text-xs font-medium text-cyan-200 transition-colors hover:text-cyan-100"
                            >
                              {item.alert_id}
                            </Link>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="max-w-[320px] truncate text-xs font-medium text-slate-200">
                              {item.title}
                            </p>
                            <p className="mt-0.5 truncate font-mono text-[10px] text-slate-500">
                              {item.attacker_id} → {item.victim_id}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-400">
                              <ChannelIcon
                                className="size-3.5 text-slate-500"
                                strokeWidth={1.8}
                              />
                              {item.channel}
                            </span>
                          </td>
                          <td className="px-4 py-3.5">
                            <RiskBadge level={item.risk_level} />
                          </td>
                          <td className="px-4 py-3.5" title={item.timestamp}>
                            <p className="whitespace-nowrap text-xs text-slate-300">
                              {date}
                            </p>
                            <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                              {time}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <AlertStatusBadge status={item.status} />
                          </td>
                          <td className="px-4 py-3.5">
                            <Link
                              to={`/alerts/${item.alert_id}`}
                              aria-label={`Open ${item.alert_id}`}
                            >
                              <ArrowRight className="size-3.5 text-slate-600" />
                            </Link>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="px-6 py-12 text-center">
                <p className="text-sm font-medium text-slate-300">
                  No evidence returned
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Try a different alert ID from the dataset.
                </p>
              </div>
            )}
          </Card>
        </>
      ) : (
        <Card>
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="flex size-12 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
              <GitBranch className="size-5" strokeWidth={1.8} />
            </span>
            <p className="mt-4 text-sm font-medium text-slate-200">
              Ready to correlate
            </p>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              Enter one or more existing alert IDs above. The backend matches
              alerts that share both the same attacker and victim and returns
              the full evidence set.
            </p>
            <Button
              variant="secondary"
              size="sm"
              to="/alerts"
              icon={ShieldAlert}
              className="mt-4"
            >
              Browse alert IDs
            </Button>
          </div>
        </Card>
      )}
    </div>
  )
}
