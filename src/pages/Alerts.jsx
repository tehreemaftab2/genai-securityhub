import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Network,
  SearchX,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import AlertStatusBadge from '../components/common/AlertStatusBadge.jsx'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import RiskBadge from '../components/common/RiskBadge.jsx'
import StatCard from '../components/common/StatCard.jsx'
import TablePagination from '../components/common/TablePagination.jsx'
import { ErrorState, LoadingState } from '../components/common/AsyncState.jsx'
import AlertFilters, {
  buildAlertParams,
} from '../components/alerts/AlertFilters.jsx'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import {
  getAlertCount,
  getAlerts,
  getDashboardStats,
  getErrorMessage,
} from '../services/api.js'
import { formatAlertTimestamp } from '../utils/alerts.js'
import { getChannelIcon } from '../utils/channelIcons.js'

const PAGE_SIZE = 25

const EMPTY_PAGE = {
  data: [],
  total: 0,
  page: 1,
  totalPages: 0,
  hasMore: false,
}

/**
 * Alert queue backed by `GET /api/alerts`.
 *
 * Search, risk/status/channel filters and pagination are all executed by the
 * backend; only the current page of 25 rows is held in the browser.
 */
export default function Alerts() {
  const navigate = useNavigate()
  const [quickFilter, setQuickFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [channelFilter, setChannelFilter] = useState('all')
  const [query, setQuery] = useState('')
  const debouncedQuery = useDebouncedValue(query, 300)
  const [page, setPage] = useState(1)

  const [alerts, setAlerts] = useState(EMPTY_PAGE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [stats, setStats] = useState(null)
  const [statsError, setStatsError] = useState(null)
  const [counts, setCounts] = useState({})
  const [reloadKey, setReloadKey] = useState(0)

  // A new filter/search always starts from the first page.
  useEffect(() => {
    setPage(1)
  }, [quickFilter, statusFilter, channelFilter, debouncedQuery])

  useEffect(() => {
    const controller = new AbortController()
    const params = {
      ...buildAlertParams({
        quickFilter,
        statusFilter,
        channelFilter,
        search: debouncedQuery,
      }),
      skip: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    }

    setLoading(true)
    setError(null)

    getAlerts(params, { signal: controller.signal })
      .then((result) => {
        setAlerts(result)

        // If a filter change leaves the previous page beyond the new last page,
        // clamp to the last available page instead of showing a false empty.
        if (result.data.length === 0 && result.total > 0 && page > result.totalPages) {
          setPage(Math.max(1, result.totalPages))
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setError(err)
        setAlerts(EMPTY_PAGE)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [quickFilter, statusFilter, channelFilter, debouncedQuery, page, reloadKey])

  useEffect(() => {
    const controller = new AbortController()

    setStatsError(null)
    getDashboardStats({ signal: controller.signal })
      .then(setStats)
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setStatsError(err)
      })

    return () => controller.abort()
  }, [reloadKey])

  useEffect(() => {
    const controller = new AbortController()
    const requests = [
      ['all', {}],
      ['critical', { risk_level: 'Critical' }],
      ['high', { risk_level: 'High' }],
      ['medium', { risk_level: 'Medium' }],
      ['low', { risk_level: 'Low' }],
      ['resolved', { status: 'Resolved' }],
    ]

    Promise.all(
      requests.map(([key, params]) =>
        getAlertCount(params, { signal: controller.signal }).then((total) => [
          key,
          total,
        ]),
      ),
    )
      .then((entries) => setCounts(Object.fromEntries(entries)))
      .catch((err) => {
        if (err?.name === 'AbortError') return
        // Counts are auxiliary; the main list/stat errors are surfaced above.
        setCounts({})
      })

    return () => controller.abort()
  }, [reloadKey])

  const clearFilters = useCallback(() => {
    setQuickFilter('all')
    setStatusFilter('all')
    setChannelFilter('all')
    setQuery('')
  }, [])

  const openAlert = (alertId) => navigate(`/alerts/${alertId}`)

  const unresolved = stats
    ? stats.open_alerts + stats.investigating_alerts
    : '—'
  const resolvedPercent =
    stats && stats.total_alerts > 0
      ? Math.round((stats.resolved_alerts / stats.total_alerts) * 100)
      : 0

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Detection queue"
        title="Alerts"
        description="Review and triage synthetic detections across email, messaging, identity, network, cloud and endpoint channels. Select any alert to open its investigation workspace."
        badge={
          <Badge variant="warning" dot>
            Synthetic data
          </Badge>
        }
        actions={
          <>
            <Button variant="secondary" to="/remediation" icon={ShieldCheck}>
              Remediation
            </Button>
            <Button to="/threat-graph" icon={Network}>
              Threat graph
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Alerts"
          value={stats ? stats.total_alerts : '—'}
          hint="Complete synthetic detection queue"
          icon={ShieldAlert}
          tone="info"
        />
        <StatCard
          label="High Risk"
          value={stats ? stats.high_risk_alerts : '—'}
          hint="Critical + High severity"
          icon={TriangleAlert}
          tone="critical"
        />
        <StatCard
          label="Unresolved"
          value={unresolved}
          hint="Open or investigating"
          icon={Activity}
          tone="warning"
        />
        <StatCard
          label="Resolved"
          value={stats ? stats.resolved_alerts : '—'}
          hint={
            stats
              ? `${resolvedPercent}% of the queue closed`
              : 'Statistics unavailable'
          }
          icon={ShieldCheck}
          tone="success"
        />
      </div>

      {statsError ? (
        <Card className="border-red-400/20 bg-red-500/[0.04] p-4">
          <ErrorState
            title="Dashboard statistics unavailable"
            error={getErrorMessage(statsError)}
            onRetry={() => setReloadKey((key) => key + 1)}
            className="py-6"
          />
        </Card>
      ) : null}

      <Card className="overflow-hidden">
        <div className="border-b border-white/[0.06] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Alert queue</h2>
              <p className="mt-1 text-xs text-slate-500">
                Newest detections first. Click a row to investigate the alert.
              </p>
            </div>
            <Badge variant="neutral">
              {loading ? 'Loading…' : `${alerts.total} matching`}
            </Badge>
          </div>

          <div className="mt-4">
            <AlertFilters
              quickFilter={quickFilter}
              onQuickFilterChange={(next) => {
                setQuickFilter(next)
                setStatusFilter('all')
              }}
              statusFilter={statusFilter}
              onStatusFilterChange={(next) => {
                if (quickFilter === 'resolved') setQuickFilter('all')
                setStatusFilter(next)
              }}
              channelFilter={channelFilter}
              onChannelFilterChange={setChannelFilter}
              query={query}
              onQueryChange={setQuery}
              onClear={clearFilters}
              counts={counts}
              total={stats?.total_alerts ?? alerts.total}
              matching={loading ? null : alerts.total}
              disabled={loading}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left">
            <caption className="sr-only">
              Synthetic security alerts with attacker, victim, channel,
              description, risk level, timestamp and current status
            </caption>

            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.015]">
                {[
                  'Alert ID',
                  'Attacker',
                  'Victim',
                  'Channel',
                  'Description',
                  'Risk Level',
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
              {loading ? (
                <tr>
                  <td colSpan={9}>
                    <LoadingState label="Loading alerts from the API…" />
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={9}>
                    <ErrorState
                      title="Unable to load alerts"
                      error={getErrorMessage(error)}
                      onRetry={() => setReloadKey((key) => key + 1)}
                    />
                  </td>
                </tr>
              ) : alerts.data.length > 0 ? (
                alerts.data.map((alert) => {
                  const ChannelIcon = getChannelIcon(alert.channel)
                  const { date, time } = formatAlertTimestamp(alert.timestamp)

                  return (
                    <tr
                      key={alert.id}
                      tabIndex={0}
                      onClick={() => openAlert(alert.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          openAlert(alert.id)
                        }
                      }}
                      aria-label={`Open investigation for ${alert.id}`}
                      className="cursor-pointer transition-colors duration-150 hover:bg-white/[0.03] focus-visible:bg-white/[0.04] focus-visible:outline-none"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/alerts/${alert.id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="font-mono text-xs font-medium text-cyan-200 transition-colors hover:text-cyan-100"
                        >
                          {alert.id}
                        </Link>
                      </td>

                      <td className="px-4 py-3.5">
                        <Link
                          to={`/entities/${alert.attacker_id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="whitespace-nowrap font-mono text-[11px] text-red-200/90 transition-colors hover:text-red-100"
                        >
                          {alert.attacker_id}
                        </Link>
                      </td>

                      <td className="px-4 py-3.5">
                        <Link
                          to={`/entities/${alert.victim_id}`}
                          onClick={(event) => event.stopPropagation()}
                          className="whitespace-nowrap font-mono text-[11px] text-sky-200/90 transition-colors hover:text-sky-100"
                        >
                          {alert.victim_id}
                        </Link>
                      </td>

                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-400">
                          <ChannelIcon
                            className="size-3.5 text-slate-500"
                            strokeWidth={1.8}
                          />
                          {alert.channel}
                        </span>
                      </td>

                      <td className="px-4 py-3.5">
                        <div
                          className="max-w-[300px]"
                          title={`${alert.title} — ${alert.summary}`}
                        >
                          <p className="truncate text-xs font-medium text-slate-200">
                            {alert.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-slate-500">
                            {alert.summary}
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <RiskBadge level={alert.risk_level} />
                      </td>

                      <td className="px-4 py-3.5" title={alert.timestamp}>
                        <div className="whitespace-nowrap">
                          <p className="text-xs text-slate-300">{date}</p>
                          <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                            {time}
                          </p>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <AlertStatusBadge status={alert.status} />
                      </td>

                      <td className="px-4 py-3.5">
                        <ArrowRight className="size-3.5 text-slate-600" />
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={9}>
                    <div className="px-6 py-14 text-center">
                      <span className="mx-auto flex size-10 items-center justify-center rounded-full border border-white/[0.07] bg-white/[0.03] text-slate-500">
                        <SearchX className="size-4" />
                      </span>
                      <p className="mt-3 text-sm font-medium text-slate-300">
                        No alerts found
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Adjust the search term or clear the active filters.
                      </p>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={clearFilters}
                        icon={X}
                        className="mt-4"
                      >
                        Clear filters
                      </Button>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!loading && !error ? (
          <TablePagination
            page={alerts.page}
            totalPages={alerts.totalPages}
            total={alerts.total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            label="alerts"
          />
        ) : null}

        <div className="flex flex-col gap-1 border-t border-white/[0.06] px-4 py-3 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <p>All records are synthetic and safe for demonstration.</p>
          <p className="font-mono tracking-wide">
            Backend-paginated · UTC · No live telemetry
          </p>
        </div>
      </Card>
    </div>
  )
}
