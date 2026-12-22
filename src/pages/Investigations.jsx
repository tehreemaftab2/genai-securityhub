import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronDown,
  Clock3,
  FolderSearch,
  GitBranch,
  Network,
  RefreshCw,
  SearchX,
  Sparkles,
  TriangleAlert,
  X,
} from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import RiskBadge from '../components/common/RiskBadge.jsx'
import TablePagination from '../components/common/TablePagination.jsx'
import { EmptyState, ErrorState, LoadingState } from '../components/common/AsyncState.jsx'
import UnifiedThreatsPanel from '../components/security/UnifiedThreatsBanner.jsx'
import {
  getAiIncident,
  getAiIncidents,
  getErrorMessage,
  recomputeAiAnalysis,
} from '../services/api.js'
import { formatAlertTimestamp } from '../utils/alerts.js'
import { cn } from '../utils/cn.js'

const PAGE_SIZE = 20
const RISK_LEVELS = ['Critical', 'High', 'Medium', 'Low']
const CHANNELS = ['Email', 'WhatsApp', 'Identity', 'Network', 'Cloud', 'Endpoint']

const RISK_ROW = {
  Critical: 'border-l-red-500/60',
  High: 'border-l-orange-400/60',
  Medium: 'border-l-amber-400/60',
  Low: 'border-l-emerald-400/60',
}

const SCORE_COLOR = {
  Critical: 'text-red-300',
  High: 'text-orange-300',
  Medium: 'text-amber-300',
  Low: 'text-emerald-300',
}

function ScoreMeter({ score, band }) {
  const color = {
    Critical: 'from-red-500 to-red-400',
    High: 'from-orange-500 to-orange-400',
    Medium: 'from-amber-500 to-amber-400',
    Low: 'from-emerald-500 to-emerald-400',
  }[band] ?? 'from-cyan-400 to-sky-400'

  return (
    <div className="flex items-center gap-2">
      <span className={cn('w-7 font-mono text-xs font-semibold tabular-nums', SCORE_COLOR[band])}>
        {score}
      </span>
      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-white/[0.06]">
        <div
          className={cn('h-full rounded-full bg-gradient-to-r', color)}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  )
}

function IncidentRow({ incident, isActive, onClick }) {
  return (
    <tr
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onClick() } }}
      aria-label={`Open incident ${incident.incident_id}`}
      className={cn(
        'cursor-pointer border-l-2 transition-colors duration-150 hover:bg-white/[0.03] focus-visible:bg-white/[0.04] focus-visible:outline-none',
        RISK_ROW[incident.combined_risk] ?? 'border-l-transparent',
        isActive && 'bg-cyan-400/[0.04]',
      )}
    >
      <td className="px-4 py-3.5">
        <span className="font-mono text-xs font-medium text-cyan-200">
          {incident.incident_id}
        </span>
      </td>
      <td className="px-4 py-3.5">
        <RiskBadge level={incident.combined_risk} />
      </td>
      <td className="px-4 py-3.5">
        <ScoreMeter score={incident.risk_score} band={incident.combined_risk} />
      </td>
      <td className="px-4 py-3.5">
        <span className="font-mono text-xs text-slate-300">{incident.alert_count}</span>
      </td>
      <td className="px-4 py-3.5">
        <div className="max-w-[140px]">
          {incident.attacker_ids.map((id) => (
            <p key={id} className="truncate font-mono text-[11px] text-red-300/90">{id}</p>
          ))}
        </div>
      </td>
      <td className="px-4 py-3.5">
        <div className="max-w-[140px]">
          {incident.victim_ids.slice(0, 2).map((id) => (
            <p key={id} className="truncate font-mono text-[11px] text-sky-300/90">{id}</p>
          ))}
          {incident.victim_ids.length > 2 && (
            <p className="text-[10px] text-slate-500">+{incident.victim_ids.length - 2} more</p>
          )}
        </div>
      </td>
      <td className="px-4 py-3.5">
        <div className="flex flex-wrap gap-1">
          {incident.channels.map((ch) => (
            <Badge key={ch} variant="neutral" className="text-[10px]">{ch}</Badge>
          ))}
        </div>
      </td>
      <td className="px-4 py-3.5">
        <div className="whitespace-nowrap">
          <p className="text-[11px] text-slate-300">{formatAlertTimestamp(incident.first_seen).date}</p>
          <p className="font-mono text-[10px] text-slate-500">
            {incident.duration_minutes >= 60
              ? `${Math.round(incident.duration_minutes / 60)}h span`
              : `${incident.duration_minutes}m span`}
          </p>
        </div>
      </td>
    </tr>
  )
}

function TimelineEvent({ event, index, isLast }) {
  const RISK_DOT = {
    Critical: 'border-red-400/50 bg-red-500/15 text-red-200',
    High: 'border-orange-400/50 bg-orange-500/15 text-orange-200',
    Medium: 'border-amber-400/50 bg-amber-500/15 text-amber-200',
    Low: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
  }

  const { date, time } = formatAlertTimestamp(event.timestamp)

  return (
    <li className={cn('relative flex gap-4', !isLast && 'pb-4')}>
      {!isLast && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-4 top-9 w-px bg-gradient-to-b from-cyan-400/25 to-white/[0.03]"
        />
      )}
      <span
        className={cn(
          'relative z-10 mt-1 flex size-8 shrink-0 items-center justify-center rounded-full border font-mono text-[10px] font-semibold',
          RISK_DOT[event.risk_level] ?? RISK_DOT.Low,
        )}
      >
        {String(index + 1).padStart(2, '0')}
      </span>
      <div className="min-w-0 flex-1 rounded-xl border border-white/[0.06] bg-white/[0.015] p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
            <Clock3 className="size-3 text-slate-500" />
            {date} · {time}
          </span>
          <Link
            to={`/alerts/${event.alert_id}`}
            className="inline-flex items-center gap-0.5 font-mono text-[11px] font-semibold text-cyan-200 transition-colors hover:text-cyan-100"
            onClick={(e) => e.stopPropagation()}
          >
            {event.alert_id}
            <ArrowUpRight className="size-3" />
          </Link>
          {event.anomaly_flag && <Badge variant="critical" dot>Anomaly</Badge>}
        </div>
        <p className="mt-1.5 text-xs font-medium text-slate-200">{event.title}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <Badge variant="neutral" className="text-[10px]">{event.channel}</Badge>
          <RiskBadge level={event.risk_level} />
          <span className="font-mono text-[10px] text-slate-500">
            AI score {event.ai_score}/100
          </span>
        </div>
      </div>
    </li>
  )
}

function IncidentDetail({ incidentId, onClose }) {
  const [incident, setIncident] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    if (!incidentId) return
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    getAiIncident(incidentId, { signal: controller.signal })
      .then((data) => { if (!controller.signal.aborted) setIncident(data) })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return
        setError(err)
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })

    return () => controller.abort()
  }, [incidentId, reloadKey])

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-4">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
            <GitBranch className="size-4" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="font-mono text-sm font-semibold text-cyan-200">{incidentId}</h2>
            <p className="mt-0.5 text-[11px] text-slate-500">Incident detail</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close incident detail"
          className="rounded-md border border-white/[0.08] p-1.5 text-slate-400 transition-colors hover:border-white/20 hover:text-slate-100"
        >
          <X className="size-4" />
        </button>
      </div>

      {loading ? (
        <LoadingState label="Loading incident detail…" />
      ) : error ? (
        <ErrorState
          title="Unable to load incident"
          error={getErrorMessage(error)}
          onRetry={() => setReloadKey((k) => k + 1)}
          className="py-8"
        />
      ) : !incident ? null : (
        <div className="space-y-5 p-4">
          {/* Risk + score */}
          <div className="flex flex-wrap items-center gap-3">
            <RiskBadge level={incident.combined_risk} />
            <ScoreMeter score={incident.risk_score} band={incident.combined_risk} />
            <Badge variant="neutral">{incident.alert_count} alerts</Badge>
            {incident.duration_minutes > 0 && (
              <Badge variant="neutral">
                {incident.duration_minutes >= 60
                  ? `${Math.round(incident.duration_minutes / 60)}h`
                  : `${incident.duration_minutes}m`}{' '}
                span
              </Badge>
            )}
          </div>

          {/* Grouping explanation */}
          <div className="rounded-lg border border-cyan-400/15 bg-cyan-400/[0.04] p-3">
            <p className="text-[11px] font-medium text-cyan-200">Why alerts were grouped</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              {incident.grouping_explanation}
            </p>
            <ul className="mt-2 space-y-1">
              {incident.grouping_signals.map((signal, i) => (
                <li key={i} className="flex items-start gap-1.5 text-[10px] text-slate-500">
                  <span className="mt-0.5 size-1.5 shrink-0 rounded-full bg-cyan-400/40" />
                  {signal}
                </li>
              ))}
            </ul>
          </div>

          {/* Attacker / victim / channels */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">Attackers</p>
              <div className="mt-1.5 space-y-1">
                {incident.attacker_ids.map((id) => (
                  <Link
                    key={id}
                    to={`/entities/${id}`}
                    className="block truncate font-mono text-[11px] text-red-300 transition-colors hover:text-red-200"
                  >
                    {id}
                  </Link>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">Victims</p>
              <div className="mt-1.5 space-y-1">
                {incident.victim_ids.map((id) => (
                  <Link
                    key={id}
                    to={`/entities/${id}`}
                    className="block truncate font-mono text-[11px] text-sky-300 transition-colors hover:text-sky-200"
                  >
                    {id}
                  </Link>
                ))}
              </div>
            </div>
            <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">Channels</p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {incident.channels.map((ch) => (
                  <Badge key={ch} variant="info" className="text-[10px]">{ch}</Badge>
                ))}
              </div>
            </div>
          </div>

          {/* Time range */}
          <div className="flex flex-wrap gap-4 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-[11px]">
            <div>
              <p className="text-slate-500">First seen</p>
              <p className="mt-0.5 font-mono text-slate-300">
                {formatAlertTimestamp(incident.first_seen).date}{' '}
                {formatAlertTimestamp(incident.first_seen).time}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Last seen</p>
              <p className="mt-0.5 font-mono text-slate-300">
                {formatAlertTimestamp(incident.last_seen).date}{' '}
                {formatAlertTimestamp(incident.last_seen).time}
              </p>
            </div>
          </div>

          {/* Timeline */}
          <div>
            <p className="mb-3 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
              Attack timeline · {incident.timeline.length} events
            </p>
            <ol className="relative">
              {incident.timeline.map((event, i) => (
                <TimelineEvent
                  key={event.alert_id}
                  event={event}
                  index={i}
                  isLast={i === incident.timeline.length - 1}
                />
              ))}
            </ol>
          </div>

          {/* Quick links */}
          <div className="flex flex-wrap gap-2 border-t border-white/[0.06] pt-3">
            <Button
              variant="secondary"
              size="sm"
              to={`/threat-graph?focus=${incident.attacker_ids[0]}`}
              icon={Network}
              iconRight={ArrowRight}
            >
              View attacker in graph
            </Button>
          </div>

          <p className="text-[10px] leading-relaxed text-slate-600">
            AI-assisted analysis — analyst makes the final decision. All data is synthetic.
          </p>
        </div>
      )}
    </Card>
  )
}

export default function Investigations() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const activeIncidentId = searchParams.get('incident') || null

  const [incidents, setIncidents] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [recomputing, setRecomputing] = useState(false)
  const [recomputeMsg, setRecomputeMsg] = useState(null)

  const [page, setPage] = useState(1)
  const [riskFilter, setRiskFilter] = useState('')
  const [channelFilter, setChannelFilter] = useState('')
  const [sortOrder, setSortOrder] = useState('risk')
  const [search, setSearch] = useState('')

  const searchRef = useRef(search)
  searchRef.current = search

  // Reset page when filters change
  useEffect(() => { setPage(1) }, [riskFilter, channelFilter, sortOrder, search])

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setError(null)

    const params = {
      skip: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
      sort: sortOrder,
    }
    if (riskFilter) params.risk_level = riskFilter
    if (channelFilter) params.channel = channelFilter
    if (search.trim()) params.search = search.trim()

    getAiIncidents(params, { signal: controller.signal })
      .then((result) => {
        if (controller.signal.aborted) return
        setIncidents(result.data)
        setTotal(result.total)
      })
      .catch((err) => {
        if (controller.signal.aborted || err?.name === 'AbortError') return
        setError(err)
        setIncidents([])
        setTotal(0)
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })

    return () => controller.abort()
  }, [page, riskFilter, channelFilter, sortOrder, search, reloadKey])

  const handleRecompute = useCallback(async () => {
    setRecomputing(true)
    setRecomputeMsg(null)
    try {
      const result = await recomputeAiAnalysis()
      setRecomputeMsg(`Recomputed: ${result.incidents_found} incidents from ${result.alerts_analyzed} alerts in ${result.duration_ms}ms.`)
      setReloadKey((k) => k + 1)
    } catch (err) {
      setRecomputeMsg(`Recompute failed: ${getErrorMessage(err)}`)
    } finally {
      setRecomputing(false)
    }
  }, [])

  const clearFilters = useCallback(() => {
    setRiskFilter('')
    setChannelFilter('')
    setSearch('')
    setSortOrder('risk')
  }, [])

  const hasFilters = riskFilter || channelFilter || search.trim()

  const selectIncident = (id) => {
    setSearchParams(id ? { incident: id } : {}, { replace: true })
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AI-assisted analysis"
        title="Investigations"
        description="Incidents are clusters of related alerts grouped by shared attacker, victim, channel and time window. Each incident includes a chronological timeline, combined risk score and a plain-English explanation of why the alerts were grouped."
        badge={
          <Badge variant="brand" dot>
            AI-assisted analysis — analyst makes the final decision
          </Badge>
        }
        actions={
          <>
            <Button
              variant="secondary"
              onClick={handleRecompute}
              icon={RefreshCw}
              disabled={recomputing}
            >
              {recomputing ? 'Recomputing…' : 'Recompute'}
            </Button>
            <Button to="/alerts" icon={ArrowLeft} variant="secondary">
              Back to alerts
            </Button>
          </>
        }
      />

      {recomputeMsg && (
        <Card className="border-cyan-400/20 bg-cyan-400/[0.04] px-4 py-3">
          <p className="text-[11px] text-cyan-300">{recomputeMsg}</p>
        </Card>
      )}

      <UnifiedThreatsPanel showEmpty />

      <div className={cn('grid gap-6', activeIncidentId ? 'xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]' : '')}>
        {/* Incident list */}
        <Card className="overflow-hidden">
          {/* Filter bar */}
          <div className="flex flex-wrap items-center gap-3 border-b border-white/[0.06] p-4">
            <div className="flex items-center gap-2">
              <span className="flex size-8 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
                <FolderSearch className="size-4" strokeWidth={1.9} />
              </span>
              <div>
                <p className="text-sm font-semibold text-white">Incident list</p>
                <p className="text-[11px] text-slate-500">
                  {loading ? 'Loading…' : `${total} incident${total !== 1 ? 's' : ''}`}
                </p>
              </div>
            </div>

            <div className="ml-auto flex flex-wrap items-center gap-2">
              {/* Search */}
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search incidents…"
                className="h-8 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-slate-200 placeholder-slate-500 focus:border-sky-400/40 focus:outline-none focus:ring-1 focus:ring-sky-400/30"
              />

              {/* Risk filter */}
              <div className="relative">
                <select
                  value={riskFilter}
                  onChange={(e) => setRiskFilter(e.target.value)}
                  className="h-8 appearance-none rounded-lg border border-white/[0.08] bg-white/[0.03] pl-3 pr-7 text-xs text-slate-300 focus:border-sky-400/40 focus:outline-none"
                >
                  <option value="">All risk levels</option>
                  {RISK_LEVELS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-2 size-3.5 text-slate-500" />
              </div>

              {/* Channel filter */}
              <div className="relative">
                <select
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value)}
                  className="h-8 appearance-none rounded-lg border border-white/[0.08] bg-white/[0.03] pl-3 pr-7 text-xs text-slate-300 focus:border-sky-400/40 focus:outline-none"
                >
                  <option value="">All channels</option>
                  {CHANNELS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-2 size-3.5 text-slate-500" />
              </div>

              {/* Sort */}
              <div className="relative">
                <select
                  value={sortOrder}
                  onChange={(e) => setSortOrder(e.target.value)}
                  className="h-8 appearance-none rounded-lg border border-white/[0.08] bg-white/[0.03] pl-3 pr-7 text-xs text-slate-300 focus:border-sky-400/40 focus:outline-none"
                >
                  <option value="risk">Sort: Risk</option>
                  <option value="newest">Sort: Newest</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-2 size-3.5 text-slate-500" />
              </div>

              {hasFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-slate-400 transition-colors hover:text-slate-100"
                >
                  <X className="size-3" />
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <caption className="sr-only">AI-generated incidents grouped from synthetic alerts</caption>
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.015]">
                  {['Incident', 'Risk', 'Score', 'Alerts', 'Attackers', 'Victims', 'Channels', 'Time range'].map((h) => (
                    <th
                      key={h}
                      scope="col"
                      className="px-4 py-3 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-slate-500"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {loading ? (
                  <tr>
                    <td colSpan={8}><LoadingState label="Loading incidents from the AI engine…" /></td>
                  </tr>
                ) : error ? (
                  <tr>
                    <td colSpan={8}>
                      <ErrorState
                        title="Unable to load incidents"
                        error={getErrorMessage(error)}
                        onRetry={() => setReloadKey((k) => k + 1)}
                      />
                    </td>
                  </tr>
                ) : incidents.length === 0 ? (
                  <tr>
                    <td colSpan={8}>
                      <EmptyState
                        icon={SearchX}
                        title="No incidents found"
                        description={hasFilters ? 'No incidents match the active filters. Clear filters to see all incidents.' : 'No incidents are available. Try running recompute to build the analysis.'}
                        action={
                          hasFilters
                            ? <Button variant="secondary" size="sm" onClick={clearFilters} icon={X}>Clear filters</Button>
                            : null
                        }
                      />
                    </td>
                  </tr>
                ) : (
                  incidents.map((incident) => (
                    <IncidentRow
                      key={incident.incident_id}
                      incident={incident}
                      isActive={incident.incident_id === activeIncidentId}
                      onClick={() => selectIncident(
                        incident.incident_id === activeIncidentId ? null : incident.incident_id
                      )}
                    />
                  ))
                )}
              </tbody>
            </table>
          </div>

          {!loading && !error && total > 0 && (
            <TablePagination
              page={page}
              totalPages={totalPages}
              total={total}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
              label="incidents"
            />
          )}

          <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-3">
            <p className="text-[10px] text-slate-600">
              AI-assisted analysis — analyst makes the final decision. Synthetic data only.
            </p>
            <span className="inline-flex items-center gap-1 text-[10px] text-slate-600">
              <Sparkles className="size-3" />
              explainable-ai-v1
            </span>
          </div>
        </Card>

        {/* Incident detail panel */}
        {activeIncidentId && (
          <div className="min-w-0">
            <IncidentDetail
              incidentId={activeIncidentId}
              onClose={() => selectIncident(null)}
            />
          </div>
        )}
      </div>

      {!activeIncidentId && (
        <Card className="border-dashed border-white/[0.06] p-6">
          <div className="flex items-start gap-4">
            <span className="flex size-9 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
              <TriangleAlert className="size-4" strokeWidth={1.9} />
            </span>
            <div>
              <p className="text-sm font-medium text-slate-200">Select an incident to open its detail</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Click any row in the table to open the full incident panel alongside the list. The panel
                shows the grouping explanation, evidence signals, attacker/victim links and a chronological
                attack timeline with direct links to individual alerts and entities.
              </p>
            </div>
          </div>
        </Card>
      )}
    </div>
  )
}
