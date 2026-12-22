import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Link2, Network, RefreshCw } from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import TablePagination from '../components/common/TablePagination.jsx'
import { ErrorState, LoadingState } from '../components/common/AsyncState.jsx'
import {
  getConnections,
  getErrorMessage,
} from '../services/api.js'
import { formatAlertTimestamp } from '../utils/alerts.js'

const PAGE_SIZE = 50

const EMPTY_PAGE = {
  data: [],
  total: 0,
  page: 1,
  totalPages: 0,
  hasMore: false,
}

const RELATIONSHIP_LABELS = {
  attacker_to_alert: 'Attacker → Alert',
  alert_to_victim: 'Alert → Victim',
}

function ConnectionRow({ connection }) {
  const isAttackerEdge =
    connection.relationship_type === 'attacker_to_alert'
  const { date, time } = formatAlertTimestamp(connection.created_at)

  return (
    <tr className="transition-colors duration-150 hover:bg-white/[0.02]">
      <td className="px-4 py-3.5 font-mono text-[11px] text-slate-500">
        #{connection.id}
      </td>
      <td className="px-4 py-3.5">
        <span className="inline-flex items-center gap-1.5 font-mono text-[11px]">
          <span className={isAttackerEdge ? 'text-red-200' : 'text-cyan-200'}>
            {connection.source_entity_id}
          </span>
          <ArrowRight className="size-3 text-slate-600" />
          <span className={isAttackerEdge ? 'text-cyan-200' : 'text-sky-200'}>
            {connection.target_entity_id}
          </span>
        </span>
      </td>
      <td className="px-4 py-3.5">
        <Badge variant={isAttackerEdge ? 'critical' : 'info'}>
          {RELATIONSHIP_LABELS[connection.relationship_type] ??
            connection.relationship_type}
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
        <p className="whitespace-nowrap text-xs text-slate-400">{date}</p>
        <p className="mt-0.5 font-mono text-[10px] text-slate-600">{time}</p>
      </td>
    </tr>
  )
}

/**
 * Server-paginated connection records. Only the current page of
 * `GET /api/connections` is held in the browser, so the page stays responsive
 * with the full 2,000-edge dataset.
 */
export default function Connections() {
  const [page, setPage] = useState(1)
  const [result, setResult] = useState(EMPTY_PAGE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
    setError(null)

    getConnections(
      {
        skip: (page - 1) * PAGE_SIZE,
        limit: PAGE_SIZE,
      },
      { signal: controller.signal },
    )
      .then((next) => {
        setResult(next)
        if (next.data.length === 0 && next.total > 0 && page > next.totalPages) {
          setPage(Math.max(1, next.totalPages))
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setError(err)
        setResult(EMPTY_PAGE)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [page, reloadKey])

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Relationship records"
        title="Connections"
        description="Every threat-graph edge recorded by the backend: attacker → alert deliveries and alert → victim impact links. The table is paginated by the API and never loads the full connection set at once."
        badge={
          <Badge variant="info" dot>
            Read-only
          </Badge>
        }
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setReloadKey((key) => key + 1)}
              icon={RefreshCw}
            >
              Refresh
            </Button>
            <Button variant="secondary" to="/threat-graph" icon={Network}>
              Open graph
            </Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Recorded relationships
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Ordered by connection ID. Each alert contributes exactly one
              attacker edge and one victim edge.
            </p>
          </div>
          <Badge variant="neutral">
            {loading ? 'Loading…' : `${result.total} total`}
          </Badge>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left">
            <caption className="sr-only">
              Threat graph connections with source, relationship type, target,
              alert and confidence
            </caption>
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.015]">
                {[
                  'ID',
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
              {loading ? (
                <tr>
                  <td colSpan={6}>
                    <LoadingState label="Loading connections from the API…" />
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6}>
                    <ErrorState
                      title="Unable to load connections"
                      error={getErrorMessage(error)}
                      onRetry={() => setReloadKey((key) => key + 1)}
                    />
                  </td>
                </tr>
              ) : result.data.length > 0 ? (
                result.data.map((connection) => (
                  <ConnectionRow key={connection.id} connection={connection} />
                ))
              ) : (
                <tr>
                  <td colSpan={6}>
                    <div className="px-6 py-14 text-center">
                      <span className="mx-auto flex size-10 items-center justify-center rounded-full border border-white/[0.07] bg-white/[0.03] text-slate-500">
                        <Link2 className="size-4" />
                      </span>
                      <p className="mt-3 text-sm font-medium text-slate-300">
                        No connections recorded
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        The backend connection table is empty.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {!loading && !error ? (
          <TablePagination
            page={result.page}
            totalPages={result.totalPages}
            total={result.total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            label="connections"
          />
        ) : null}

        <div className="flex flex-col gap-1 border-t border-white/[0.06] px-4 py-3 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between">
          <p>Edges are deterministic field relationships, not inferred links.</p>
          <p className="font-mono tracking-wide">
            Backend-paginated · UTC · Synthetic
          </p>
        </div>
      </Card>
    </div>
  )
}
