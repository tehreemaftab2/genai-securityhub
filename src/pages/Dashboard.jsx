import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Crosshair,
  Network,
  SearchX,
  ShieldAlert,
  ShieldCheck,
  TriangleAlert,
  X,
} from 'lucide-react'
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'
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
import AiSummaryCard from '../components/ai/AiSummaryCard.jsx'
import UnifiedThreatsPanel from '../components/security/UnifiedThreatsBanner.jsx'
import { useDebouncedValue } from '../hooks/useDebouncedValue.js'
import {
  getAiSummary,
  getAlertCount,
  getAlerts,
  getDashboardStats,
  getErrorMessage,
} from '../services/api.js'
import { formatAlertTimestamp } from '../utils/alerts.js'
import { getChannelIcon } from '../utils/channelIcons.js'

const PAGE_SIZE = 10
const RECENT_ACTIVITY_LIMIT = 6

const EMPTY_PAGE = {
  data: [],
  total: 0,
  page: 1,
  totalPages: 0,
  hasMore: false,
}

const STATUS_COLORS = {
  Resolved: '#34d399',
  Investigating: '#38bdf8',
  Open: '#fbbf24',
}

export default function Dashboard() {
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
  const [recentActivity, setRecentActivity] = useState([])
  const [recentLoading, setRecentLoading] = useState(true)
  const [recentError, setRecentError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [aiSummary, setAiSummary] = useState(null)
  const [aiSummaryLoading, setAiSummaryLoading] = useState(true)
  const [aiSummaryError, setAiSummaryError] = useState(null)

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

    setRecentError(null)
    setRecentLoading(true)
    getAlerts(
      { limit: RECENT_ACTIVITY_LIMIT, skip: 0 },
      { signal: controller.signal },
    )
      .then((result) => setRecentActivity(result.data))
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setRecentError(err)
        setRecentActivity([])
      })
      .finally(() => {
        if (!controller.signal.aborted) setRecentLoading(false)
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
        setCounts({})
      })

    return () => controller.abort()
  }, [reloadKey])

  useEffect(() => {
    const controller = new AbortController()
    setAiSummaryLoading(true)
    setAiSummaryError(null)

    getAiSummary({ signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setAiSummary(data) })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return
        setAiSummaryError(err)
      })
      .finally(() => { if (!controller.signal.aborted) setAiSummaryLoading(false) })

    return () => controller.abort()
  }, [reloadKey])

  const clearFilters = useCallback(() => {
    setQuickFilter('all')
    setStatusFilter('all')
    setChannelFilter('all')
    setQuery('')
  }, [])

  const openAlert = (alertId) => navigate(`/alerts/${alertId}`)

  const resolvedPercent =
    stats && stats.total_alerts > 0
      ? Math.round((stats.resolved_alerts / stats.total_alerts) * 100)
      : 0

  const statusChartData = useMemo(() => {
    if (!stats) return []

    return [
      { name: 'Resolved', value: stats.resolved_alerts },
      { name: 'Investigating', value: stats.investigating_alerts },
      { name: 'Open', value: stats.open_alerts },
    ].filter((entry) => entry.value > 0)
  }, [stats])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Overview"
        title="Security Operations Dashboard"
        description="Operational view of synthetic detections across email, messaging, identity, network, cloud and endpoint channels. All identities, addresses and messages are fictional demonstration data."
        badge={
          <Badge variant="warning" dot>
            Synthetic data
          </Badge>
        }
        actions={
          <>
            <Button variant="secondary" to="/alerts" icon={ShieldAlert}>
              View alerts
            </Button>
            <Button
              to="/threat-graph"
              icon={Network}
              iconRight={ArrowRight}
            >
              Threat graph
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Alerts"
          value={stats ? stats.total_alerts : '—'}
          hint={
            stats
              ? `${stats.total_victims} victim entities monitored`
              : 'Loading statistics…'
          }
          icon={ShieldAlert}
          tone="info"
        />
        <StatCard
          label="Total Attackers"
          value={stats ? stats.total_attackers : '—'}
          hint="Unique attacker entities"
          icon={Crosshair}
          tone="neutral"
        />
        <StatCard
          label="High Risk"
          value={stats ? stats.high_risk_alerts : '—'}
          hint={
            stats
              ? `Critical + High across ${stats.total_alerts} alerts`
              : 'Loading statistics…'
          }
          icon={TriangleAlert}
          tone="critical"
        />
        <StatCard
          label="Resolved"
          value={stats ? stats.resolved_alerts : '—'}
          hint={
            stats
              ? `${resolvedPercent}% of all alerts closed`
              : 'Loading statistics…'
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

      <AiSummaryCard
        summary={aiSummary}
        loading={aiSummaryLoading}
        error={aiSummaryError}
        onRetry={() => setReloadKey((key) => key + 1)}
      />

      <UnifiedThreatsPanel compact showEmpty />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Alert status distribution
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Counts are recalculated from{' '}
                <code className="text-slate-400">
                  GET /api/dashboard/stats
                </code>
                .
              </p>
            </div>
            <Badge variant="info" dot>
              Live API
            </Badge>
          </div>

          <div className="mt-4 h-[230px]">
            {stats ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={statusChartData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={58}
                    outerRadius={88}
                    paddingAngle={3}
                    stroke="rgba(5, 8, 15, 0.9)"
                    strokeWidth={2}
                  >
                    {statusChartData.map((entry) => (
                      <Cell
                        key={entry.name}
                        fill={STATUS_COLORS[entry.name] ?? '#64748b'}
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#080e18',
                      border: '1px solid rgba(255,255,255,0.1)',
                      borderRadius: 8,
                      fontSize: 12,
                    }}
                    itemStyle={{ color: '#e2e8f0' }}
                    labelStyle={{ color: '#94a3b8' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            ) : statsError ? (
              <ErrorState
                title="Chart unavailable"
                error={getErrorMessage(statsError)}
                onRetry={() => setReloadKey((key) => key + 1)}
                className="h-full py-4"
              />
            ) : (
              <LoadingState
                label="Loading status distribution…"
                className="h-full py-4"
              />
            )}
          </div>

          <ul className="mt-2 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-white/[0.06] pt-4">
            {Object.entries(STATUS_COLORS).map(([name, color]) => (
              <li
                key={name}
                className="inline-flex items-center gap-2 text-[11px] text-slate-400"
              >
                <span
                  aria-hidden="true"
                  className="size-2 rounded-full"
                  style={{ backgroundColor: color }}
                />
                {name}
                {stats ? (
                  <span className="font-mono text-slate-500">
                    {name === 'Resolved'
                      ? stats.resolved_alerts
                      : name === 'Investigating'
                        ? stats.investigating_alerts
                        : stats.open_alerts}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Recent activity
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Latest alerts in chronological order across all channels.
              </p>
            </div>
            <Badge variant="neutral">
              Latest {recentActivity.length}
            </Badge>
          </div>

          {recentError ? (
            <ErrorState
              title="Unable to load recent activity"
              error={getErrorMessage(recentError)}
              onRetry={() => setReloadKey((key) => key + 1)}
              className="py-8"
            />
          ) : recentLoading ? (
            <LoadingState label="Loading recent activity…" className="py-8" />
          ) : recentActivity.length === 0 ? (
            <div className="mt-4 rounded-lg border border-dashed border-white/[0.08] bg-white/[0.015] px-4 py-8 text-center">
              <p className="text-xs font-medium text-slate-300">
                No recent activity
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                The backend has not returned any alerts yet.
              </p>
            </div>
          ) : (
            <ol className="mt-4 grid grid-cols-1 gap-2">
              {recentActivity.map((alert) => {
                const { date, time } = formatAlertTimestamp(alert.timestamp)

                return (
                  <li key={alert.id} className="min-w-0">
                    <Link
                      to={`/alerts/${alert.id}`}
                      className="block rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 transition-colors duration-150 hover:border-cyan-400/25 hover:bg-white/[0.04]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p
                          className="min-w-0 flex-1 truncate text-xs font-medium text-slate-200"
                          title={alert.title}
                        >
                          {alert.title}
                        </p>
                        <RiskBadge level={alert.risk_level} />
                      </div>

                      <p className="mt-2 truncate font-mono text-[10px] text-slate-500">
                        {alert.attacker_id} · {alert.channel}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <p className="font-mono text-[10px] text-slate-600">
                          {date} · {time}
                        </p>
                        <AlertStatusBadge status={alert.status} />
                      </div>
                    </Link>
                  </li>
                )
              })}
            </ol>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="border-b border-white/[0.06] p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Recent alerts
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                Searchable, backend-filtered detections. Only the current page
                is loaded.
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
          <table className="w-full min-w-[900px] border-collapse text-left">
            <caption className="sr-only">
              Synthetic security alerts with attacker, channel, description,
              risk level, timestamp and status
            </caption>

            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.015]">
                {[
                  'Alert ID',
                  'Attacker',
                  'Channel',
                  'Description',
                  'Risk Level',
                  'Timestamp',
                  'Status',
                ].map((heading) => (
                  <th
                    key={heading}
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
                  <td colSpan={7}>
                    <LoadingState label="Loading alerts from the API…" />
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={7}>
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
                          className="whitespace-nowrap font-mono text-[11px] text-sky-300/90 transition-colors hover:text-sky-200"
                        >
                          {alert.attacker_id}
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
                          className="max-w-[320px]"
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
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={7}>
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
