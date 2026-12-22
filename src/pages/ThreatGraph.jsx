import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Crosshair,
  LoaderCircle,
  Network,
  RefreshCw,
  ShieldAlert,
  Users,
} from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import StatCard from '../components/common/StatCard.jsx'
import { ErrorState, LoadingState } from '../components/common/AsyncState.jsx'
import GraphDetailsPanel from '../components/graph/GraphDetailsPanel.jsx'
import GraphLegend from '../components/graph/GraphLegend.jsx'
import ThreatGraphCanvas from '../components/graph/ThreatGraphCanvas.jsx'
import UnifiedThreatsPanel from '../components/security/UnifiedThreatsBanner.jsx'
import {
  getAlert,
  getAlerts,
  getConnections,
  getDashboardStats,
  getErrorMessage,
} from '../services/api.js'
import { cn } from '../utils/cn.js'
import {
  buildThreatGraph,
  filterThreatGraph,
  GRAPH_FILTERS,
  MAX_GRAPH_ALERTS,
} from '../utils/threatGraph.js'

const FILTER_HINTS = {
  all: 'Every rendered attacker, alert and victim from the backend dataset.',
  attackers:
    'Attacker entities only. Switch to All Entities or High Risk to trace their relationships.',
  victims:
    'Victim entities only. Each victim is linked to the alerts that target it.',
  alerts: 'Alert events only, ordered by risk and recency.',
  high: 'High-risk alerts (Critical + High) shown with their linked attackers and victims so every visible connection stays valid.',
}

const CONNECTION_PAGE_LIMIT = 500

function buildGraph(alerts, connections, stats, focusId) {
  const totals = stats
    ? {
        alerts: stats.total_alerts,
        attackers: stats.total_attackers,
        victims: stats.total_victims,
        highRiskAlerts: stats.high_risk_alerts,
      }
    : undefined

  return buildThreatGraph(alerts, {
    limit: MAX_GRAPH_ALERTS,
    connections,
    totals,
    pinnedAlertIds: focusId ? [focusId] : [],
  })
}

export default function ThreatGraph() {
  const [filter, setFilter] = useState('all')
  const [selection, setSelection] = useState(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const focusId = searchParams.get('focus')

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal

    setLoading(true)
    setError(null)

    const load = async () => {
      const [statsResult, listResult] = await Promise.allSettled([
        getDashboardStats({ signal }),
        getAlerts(
          { sort: 'risk', limit: MAX_GRAPH_ALERTS },
          { signal },
        ),
      ])

      if (signal.aborted) return

      if (listResult.status !== 'fulfilled') {
        throw listResult.reason
      }

      const stats =
        statsResult.status === 'fulfilled' ? statsResult.value : null
      const alerts = [...listResult.value.data]

      // Deep links from the alert investigation page must work even when the
      // focused alert falls outside the risk-prioritised rendering slice.
      if (focusId && !alerts.some((alert) => alert.id === focusId)) {
        const focused = await getAlert(focusId, { signal }).catch(() => null)
        if (signal.aborted) return
        if (focused) alerts.push(focused)
      }

      const alertIds = alerts.map((alert) => alert.id)
      let connections = []

      if (alertIds.length > 0) {
        const connectionResult = await getConnections(
          {
            alert_ids: alertIds.join(','),
            limit: CONNECTION_PAGE_LIMIT,
          },
          { signal },
        )
        if (signal.aborted) return
        connections = connectionResult.data
      }

      setData({ alerts, connections, stats })
    }

    load()
      .catch((err) => {
        if (signal.aborted || err?.name === 'AbortError') return
        setError(err)
        setData(null)
      })
      .finally(() => {
        if (!signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [focusId, reloadKey])

  const graph = useMemo(() => {
    if (!data) return null
    return buildGraph(data.alerts, data.connections, data.stats, focusId)
  }, [data, focusId])

  const focusAlert = focusId && graph ? graph.alertById.get(focusId) : null

  const visible = useMemo(
    () => (graph ? filterThreatGraph(graph, filter) : { nodes: [], edges: [] }),
    [graph, filter],
  )

  const filterCounts = useMemo(() => {
    if (!graph) {
      return { all: 0, attackers: 0, victims: 0, alerts: 0, high: 0 }
    }

    return {
      all:
        graph.stats.renderedAttackers +
        graph.stats.renderedVictims +
        graph.stats.renderedAlerts,
      attackers: graph.stats.renderedAttackers,
      victims: graph.stats.renderedVictims,
      alerts: graph.stats.renderedAlerts,
      high: graph.stats.renderedHighRisk,
    }
  }, [graph])

  const handleSelect = useCallback((next) => setSelection(next), [])

  const clearFocusParam = useCallback(() => {
    const next = new URLSearchParams(searchParams)
    if (!next.has('focus')) return
    next.delete('focus')
    setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])

  const handleFilterChange = useCallback(
    (nextFilter) => {
      setFilter(nextFilter)
      setSelection(null)
      clearFocusParam()
    },
    [clearFocusParam],
  )

  const handleReset = useCallback(() => {
    setFilter('all')
    setSelection(null)
    clearFocusParam()
  }, [clearFocusParam])

  const handleShowFullGraph = useCallback(() => {
    setFilter('all')
    setSelection(null)
    setSearchParams({}, { replace: true })
  }, [setSearchParams])

  // Deep link from the alert investigation page: select the alert node so the
  // graph drawer opens with its attacker and victim relationships highlighted.
  useEffect(() => {
    if (!focusId || !graph) return

    const nodeId = `alert:${focusId}`
    if (graph.nodeById.has(nodeId)) {
      setSelection({ type: 'node', id: nodeId })
    }
  }, [focusId, graph])

  useEffect(() => {
    if (!selection) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSelection(null)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [selection])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Entity relationships"
        title="Threat Graph"
        description="Interactive map of synthetic attackers, alert events and victims loaded from the backend API. Every edge comes from the recorded connections — attacker → alert → victim — with no inferred links."
        badge={
          <Badge variant="warning" dot>
            Synthetic data
          </Badge>
        }
        actions={
          <Badge variant="info" dot>
            Interactive canvas
          </Badge>
        }
      />

      <UnifiedThreatsPanel compact showEmpty={false} />

      {focusAlert ? (
        <Card className="border-cyan-400/20 bg-cyan-400/[0.04] p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-start gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-cyan-400/25 bg-cyan-400/10 text-cyan-300">
                <Crosshair className="size-4" strokeWidth={1.9} />
              </span>
              <div className="min-w-0">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-cyan-300/80">
                  Focused investigation
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-white">
                  {focusAlert.id} · {focusAlert.title}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Attacker relationship and victim impact edges are highlighted.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                to={`/alerts/${focusAlert.id}`}
                icon={ShieldAlert}
              >
                Open full investigation
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleShowFullGraph}
                icon={Network}
              >
                Show complete graph
              </Button>
            </div>
          </div>
        </Card>
      ) : null}

      {loading ? (
        <Card>
          <LoadingState
            label="Loading the threat graph from the API…"
            className="py-20"
          />
        </Card>
      ) : error ? (
        <Card>
          <ErrorState
            title="Unable to load the threat graph"
            error={getErrorMessage(error)}
            onRetry={() => setReloadKey((key) => key + 1)}
            className="py-16"
          />
        </Card>
      ) : !graph ? (
        <Card>
          <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
            <LoaderCircle className="size-5 animate-spin text-sky-400" />
            <p className="text-xs text-slate-500">Preparing the graph…</p>
          </div>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Attackers"
              value={graph.stats.attackers}
              hint="Distinct attacker identifiers in the dataset"
              icon={Crosshair}
              tone="critical"
            />
            <StatCard
              label="Total Victims"
              value={graph.stats.victims}
              hint="Distinct targeted identities in the dataset"
              icon={Users}
              tone="info"
            />
            <StatCard
              label="Total Alerts"
              value={graph.stats.alerts}
              hint={`${graph.stats.highRiskAlerts} high-risk events`}
              icon={ShieldAlert}
              tone="warning"
            />
            <StatCard
              label="Connected Groups"
              value={graph.stats.groups}
              hint="Distinct clusters in the rendered slice"
              icon={Network}
              tone="neutral"
            />
          </div>

          <Card className="overflow-hidden">
            <div className="border-b border-white/[0.06] p-4 sm:p-5">
              <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
                <div
                  role="group"
                  aria-label="Graph filters"
                  className="flex flex-wrap gap-1.5"
                >
                  {GRAPH_FILTERS.map((item) => {
                    const isActive = filter === item.id

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleFilterChange(item.id)}
                        aria-pressed={isActive}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-150',
                          isActive
                            ? 'border-sky-400/30 bg-sky-400/10 text-sky-200'
                            : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:border-white/[0.14] hover:bg-white/[0.04] hover:text-slate-200',
                        )}
                      >
                        {item.label}
                        <span
                          className={cn(
                            'rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none',
                            isActive
                              ? 'bg-sky-400/15 text-sky-200'
                              : 'bg-white/[0.04] text-slate-500',
                          )}
                        >
                          {filterCounts[item.id]}
                        </span>
                      </button>
                    )
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="neutral">
                    {visible.nodes.length} visible entities
                  </Badge>
                  <Badge variant="neutral">
                    {visible.edges.length} relationships
                  </Badge>
                </div>
              </div>

              <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
                {FILTER_HINTS[filter]}
              </p>

              {graph.stats.truncated ? (
                <div className="mt-2 flex flex-col gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.06] px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                  <p className="text-[11px] leading-relaxed text-amber-200/80">
                    Performance mode: drawing the {graph.stats.renderedAlerts}{' '}
                    highest-risk of {graph.stats.totalAlerts} alerts so the
                    canvas stays responsive. Statistics above reflect the full
                    dataset.
                  </p>
                  <button
                    type="button"
                    onClick={() => setReloadKey((key) => key + 1)}
                    className="inline-flex shrink-0 items-center gap-1 text-[11px] text-amber-200 transition-colors hover:text-amber-100"
                  >
                    <RefreshCw className="size-3" />
                    Reload graph
                  </button>
                </div>
              ) : null}
            </div>

            <div className="relative h-[520px] w-full sm:h-[580px] xl:h-[640px]">
              <ThreatGraphCanvas
                graph={graph}
                visible={visible}
                selection={selection}
                onSelect={handleSelect}
                onReset={handleReset}
              />

              <GraphDetailsPanel
                selection={selection}
                graph={graph}
                onClose={() => setSelection(null)}
              />
            </div>

            <div className="border-t border-white/[0.06] px-4 py-3 sm:px-5">
              <GraphLegend stats={graph.stats} />
            </div>
          </Card>
        </>
      )}
    </div>
  )
}
