import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Link2,
  Network,
  ShieldAlert,
  ShieldOff,
  UserRound,
  UserX,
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
import {
  getConnections,
  getEntity,
  getErrorMessage,
} from '../services/api.js'
import { formatAlertTimestamp } from '../utils/alerts.js'
import { getHighestRiskLevel } from '../utils/cases.js'
import { getChannelIcon } from '../utils/channelIcons.js'

const ALERT_PAGE_SIZE = 10
const CONNECTION_LIMIT = 100

const EMPTY_ALERT_PAGE = {
  data: [],
  total: 0,
  page: 1,
  totalPages: 0,
  hasMore: false,
}

function MissingEntity({ entityId }) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Card className="w-full max-w-md p-8 text-center">
        <span className="mx-auto flex size-12 items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-400">
          <ShieldOff className="size-5" strokeWidth={1.8} />
        </span>
        <p className="mt-5 font-mono text-[11px] tracking-[0.2em] text-sky-400/80">
          Entity not found
        </p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight text-white">
          {entityId}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-500">
          This attacker or victim does not exist in the synthetic dataset.
        </p>
        <Button to="/alerts" icon={ArrowLeft} className="mt-6">
          Back to alerts
        </Button>
      </Card>
    </div>
  )
}

function RelationshipLabel({ connection }) {
  const isAttackerEdge =
    connection.relationship_type === 'attacker_to_alert'

  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
      <span className={isAttackerEdge ? 'text-red-200' : 'text-cyan-200'}>
        {connection.source_entity_id}
      </span>
      <ArrowRight className="size-3 text-slate-600" />
      <span className={isAttackerEdge ? 'text-cyan-200' : 'text-sky-200'}>
        {connection.target_entity_id}
      </span>
    </span>
  )
}

/**
 * Entity investigation workspace. Loads the entity and one page of its
 * associated alerts from `GET /api/entities/{entity_id}` and the recorded
 * graph edges from `GET /api/connections?entity_id=...`.
 */
export default function EntityDetails() {
  const { entityId } = useParams()
  const [page, setPage] = useState(1)
  const [entityPage, setEntityPage] = useState(EMPTY_ALERT_PAGE)
  const [connections, setConnections] = useState({
    data: [],
    total: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [connectionsLoading, setConnectionsLoading] = useState(true)
  const [connectionsError, setConnectionsError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
    setError(null)

    getEntity(
      entityId,
      {
        skip: (page - 1) * ALERT_PAGE_SIZE,
        limit: ALERT_PAGE_SIZE,
      },
      { signal: controller.signal },
    )
      .then((result) => {
        setEntityPage(result)
        if (
          result.data.length === 0 &&
          result.total > 0 &&
          page > result.totalPages
        ) {
          setPage(Math.max(1, result.totalPages))
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setError(err)
        setEntityPage(EMPTY_ALERT_PAGE)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [entityId, page, reloadKey])

  useEffect(() => {
    const controller = new AbortController()

    setConnectionsLoading(true)
    setConnectionsError(null)

    getConnections(
      { entity_id: entityId, limit: CONNECTION_LIMIT },
      { signal: controller.signal },
    )
      .then((result) => setConnections(result))
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setConnectionsError(err)
        setConnections({ data: [], total: 0 })
      })
      .finally(() => {
        if (!controller.signal.aborted) setConnectionsLoading(false)
      })

    return () => controller.abort()
  }, [entityId, reloadKey])

  const highestRisk = useMemo(
    () =>
      getHighestRiskLevel(
        entityPage.data.map((alert) => alert.risk_level),
      ),
    [entityPage.data],
  )

  if (loading && entityPage.total === 0 && !error) {
    return (
      <Card>
        <LoadingState
          label={`Loading entity ${entityId} from the API…`}
          className="py-24"
        />
      </Card>
    )
  }

  if (error) {
    if (error.status === 404) return <MissingEntity entityId={entityId} />

    return (
      <Card>
        <ErrorState
          title="Unable to load this entity"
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

  const isVictim = entityPage.entity_type === 'victim'
  const EntityIcon = isVictim ? UserRound : UserX

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Entity investigation · ${
          isVictim ? 'Victim' : 'Attacker'
        }`}
        title={entityPage.entity_id ?? entityId}
        description={
          entityPage.description ||
          'Synthetic attacker or victim referenced by the alert dataset.'
        }
        badge={
          <span className="flex flex-wrap items-center gap-2">
            <Badge variant={isVictim ? 'info' : 'critical'} dot>
              {isVictim ? 'Victim' : 'Attacker'}
            </Badge>
            {highestRisk ? <RiskBadge level={highestRisk} /> : null}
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
              Threat graph
            </Button>
          </>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Associated Alerts"
          value={entityPage.alert_total ?? entityPage.total}
          hint="Alerts where this entity appears"
          icon={ShieldAlert}
          tone="warning"
        />
        <StatCard
          label="Connections"
          value={connectionsLoading ? '—' : connections.total}
          hint="Recorded graph relationships"
          icon={Link2}
          tone="info"
        />
        <StatCard
          label="Entity Type"
          value={isVictim ? 'Victim' : 'Attacker'}
          hint="Field in the entity table"
          icon={EntityIcon}
          tone={isVictim ? 'info' : 'critical'}
        />
        <StatCard
          label="Highest Risk"
          value={highestRisk ?? '—'}
          hint="Across the alerts on this page"
          icon={ShieldAlert}
          tone={highestRisk === 'Critical' ? 'critical' : 'neutral'}
        />
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Associated alerts
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Paged directly by the backend. Select an alert to open its
              investigation workspace.
            </p>
          </div>
          <Badge variant="neutral">
            {loading ? 'Loading…' : `${entityPage.total} matching`}
          </Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <caption className="sr-only">
              Alerts associated with this entity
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
                  <td colSpan={6}>
                    <LoadingState label="Loading associated alerts…" />
                  </td>
                </tr>
              ) : entityPage.data.length > 0 ? (
                entityPage.data.map((alert) => {
                  const ChannelIcon = getChannelIcon(alert.channel)
                  const { date, time } = formatAlertTimestamp(alert.timestamp)

                  return (
                    <tr
                      key={alert.id}
                      className="transition-colors duration-150 hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/alerts/${alert.id}`}
                          className="font-mono text-xs font-medium text-cyan-200 transition-colors hover:text-cyan-100"
                        >
                          {alert.id}
                        </Link>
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
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-slate-400">
                          <ChannelIcon
                            className="size-3.5 text-slate-500"
                            strokeWidth={1.8}
                          />
                          {alert.channel}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <RiskBadge level={alert.risk_level} />
                      </td>
                      <td className="px-4 py-3.5" title={alert.timestamp}>
                        <p className="whitespace-nowrap text-xs text-slate-300">
                          {date}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-500">
                          {time}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <AlertStatusBadge status={alert.status} />
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={6}>
                    <div className="px-6 py-12 text-center">
                      <p className="text-sm font-medium text-slate-300">
                        No associated alerts
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        This entity does not appear in any stored alert.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!loading ? (
          <TablePagination
            page={entityPage.page}
            totalPages={entityPage.totalPages}
            total={entityPage.total}
            pageSize={ALERT_PAGE_SIZE}
            onPageChange={setPage}
            label="alerts"
          />
        ) : null}
      </Card>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Connections</h2>
            <p className="mt-1 text-xs text-slate-500">
              Recorded attacker → alert and alert → victim relationships for this
              entity.
            </p>
          </div>
          <Badge variant="neutral">
            {connectionsLoading
              ? 'Loading…'
              : `${connections.total} total`}
          </Badge>
        </div>

        {connectionsLoading ? (
          <LoadingState label="Loading connections…" />
        ) : connectionsError ? (
          <ErrorState
            title="Unable to load connections"
            error={getErrorMessage(connectionsError)}
            onRetry={() => setReloadKey((key) => key + 1)}
            className="py-10"
          />
        ) : connections.data.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left">
              <caption className="sr-only">
                Recorded graph connections for this entity
              </caption>
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.015]">
                  {[
                    'Relationship',
                    'Type',
                    'Alert',
                    'Confidence',
                    'Recorded',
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
                {connections.data.map((connection) => {
                  const { date, time } = formatAlertTimestamp(
                    connection.created_at,
                  )

                  return (
                    <tr
                      key={connection.id}
                      className="transition-colors duration-150 hover:bg-white/[0.02]"
                    >
                      <td className="px-4 py-3.5">
                        <RelationshipLabel connection={connection} />
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge
                          variant={
                            connection.relationship_type ===
                            'attacker_to_alert'
                              ? 'critical'
                              : 'info'
                          }
                        >
                          {connection.relationship_type}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5">
                        <Link
                          to={`/alerts/${connection.alert_id}`}
                          className="font-mono text-[11px] text-cyan-200 transition-colors hover:text-cyan-100"
                        >
                          {connection.alert_id}
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs text-slate-400">
                        {Math.round(connection.confidence_score * 100)}%
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="whitespace-nowrap text-xs text-slate-400">
                          {date}
                        </p>
                        <p className="mt-0.5 font-mono text-[10px] text-slate-600">
                          {time}
                        </p>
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
              No connections recorded
            </p>
            <p className="mt-1 text-xs text-slate-500">
              This entity has no stored relationship edges.
            </p>
          </div>
        )}

        {!connectionsLoading &&
        !connectionsError &&
        connections.total > connections.data.length ? (
          <p className="border-t border-white/[0.06] px-4 py-3 text-[11px] text-slate-600">
            Showing the first {connections.data.length} of{' '}
            {connections.total} connections.
          </p>
        ) : null}
      </Card>
    </div>
  )
}
