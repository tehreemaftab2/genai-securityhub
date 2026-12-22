import { useEffect, useMemo, useState } from 'react'
import {
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  LockKeyhole,
  ShieldCheck,
  TriangleAlert,
  Zap,
} from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import StatCard from '../components/common/StatCard.jsx'
import TablePagination from '../components/common/TablePagination.jsx'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '../components/common/AsyncState.jsx'
import ActionAuditLog from '../components/remediation/ActionAuditLog.jsx'
import RemediationCard from '../components/remediation/RemediationCard.jsx'
import { useActionState } from '../context/ActionContext.jsx'
import {
  getAlerts,
  getDashboardStats,
  getErrorMessage,
  getRemediationActions,
} from '../services/api.js'
import { cn } from '../utils/cn.js'

const QUEUE_PAGE_SIZE = 10
const AUDIT_PAGE_SIZE = 8

const EMPTY_PAGE = {
  data: [],
  total: 0,
  page: 1,
  totalPages: 0,
  hasMore: false,
}

const TIERS = [
  {
    id: 'all',
    label: 'All alerts',
    description: 'Every alert, highest risk first',
    params: {},
  },
  {
    id: 'high',
    label: 'High / Critical',
    description: 'Explicit analyst approval required',
    params: { risk_levels: 'Critical,High' },
  },
  {
    id: 'medium',
    label: 'Medium',
    description: 'Analyst review, no auto-execution',
    params: { risk_levels: 'Medium' },
  },
  {
    id: 'low',
    label: 'Low',
    description: 'Automatic resolution simulation',
    params: { risk_levels: 'Low' },
  },
]

/**
 * Interactive simulated remediation workspace.
 *
 * The alert queue is paginated by the backend and every decision is persisted
 * through the remediation endpoints. High/Critical containment requires an
 * explicit analyst approval; nothing is stored in browser storage.
 */
export default function Remediation() {
  const { version } = useActionState()
  const [tier, setTier] = useState('all')
  const [page, setPage] = useState(1)
  const [queue, setQueue] = useState(EMPTY_PAGE)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)

  const [auditPage, setAuditPage] = useState(1)
  const [audit, setAudit] = useState(EMPTY_PAGE)
  const [auditLoading, setAuditLoading] = useState(true)
  const [auditError, setAuditError] = useState(null)
  const [auditReloadKey, setAuditReloadKey] = useState(0)

  const [stats, setStats] = useState(null)
  const [statsError, setStatsError] = useState(null)

  const activeTier = useMemo(
    () => TIERS.find((item) => item.id === tier) ?? TIERS[0],
    [tier],
  )

  useEffect(() => {
    setPage(1)
  }, [tier])

  // Server-side alert queue. Only one page of alerts is ever in the browser.
  useEffect(() => {
    const controller = new AbortController()

    setLoading(true)
    setError(null)

    getAlerts(
      {
        ...activeTier.params,
        sort: 'risk',
        skip: (page - 1) * QUEUE_PAGE_SIZE,
        limit: QUEUE_PAGE_SIZE,
      },
      { signal: controller.signal },
    )
      .then((result) => {
        setQueue(result)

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
        setQueue(EMPTY_PAGE)
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [activeTier, page, reloadKey])

  // Queue-wide summary values come from SQL aggregate endpoints.
  useEffect(() => {
    const controller = new AbortController()

    setStatsError(null)

    Promise.all([
      getDashboardStats({ signal: controller.signal }),
      getRemediationActions(
        { limit: 1, skip: 0 },
        { signal: controller.signal },
      ),
    ])
      .then(([dashboard, actions]) => {
        setStats({
          ...dashboard,
          auditEntries: actions.total,
        })
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setStatsError(err)
      })

    return () => controller.abort()
  }, [version, reloadKey])

  // The backend audit log is paged independently from the alert queue.
  useEffect(() => {
    const controller = new AbortController()

    setAuditLoading(true)
    setAuditError(null)

    getRemediationActions(
      {
        skip: (auditPage - 1) * AUDIT_PAGE_SIZE,
        limit: AUDIT_PAGE_SIZE,
      },
      { signal: controller.signal },
    )
      .then((result) => {
        setAudit(result)

        if (
          result.data.length === 0 &&
          result.total > 0 &&
          auditPage > result.totalPages
        ) {
          setAuditPage(Math.max(1, result.totalPages))
        }
      })
      .catch((err) => {
        if (err?.name === 'AbortError') return
        setAuditError(err)
        setAudit(EMPTY_PAGE)
      })
      .finally(() => {
        if (!controller.signal.aborted) setAuditLoading(false)
      })

    return () => controller.abort()
  }, [auditPage, auditReloadKey, version])

  // A new decision should be visible at the top of the audit log immediately.
  useEffect(() => {
    setAuditPage(1)
  }, [version])

  const handleRecorded = () => {
    // The provider increments its version after a successful write, which
    // refreshes the statistics and audit log without replacing the queue cards
    // (and their in-place confirmation feedback).
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Response actions"
        title="Remediation"
        description="Review every alert and apply a simulated response. Decisions are stored in the backend audit log and validated by the backend rule engine. High and Critical containment requires explicit analyst approval."
        badge={
          <Badge variant="critical" dot>
            Simulation only
          </Badge>
        }
        actions={
          <Button variant="secondary" to="/alerts" icon={ShieldCheck}>
            Back to alerts
          </Button>
        }
      />

      <Card className="overflow-hidden border-amber-400/20 bg-amber-400/[0.04]">
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-amber-400/25 bg-amber-400/10 text-amber-300">
            <LockKeyhole className="size-4" strokeWidth={1.9} />
          </span>
          <div className="min-w-0 text-xs leading-relaxed text-amber-200/80">
            <p className="font-semibold text-amber-200">
              Academic simulation — no real systems are modified.
            </p>
            <p className="mt-1">
              Approving a high-risk action only writes a simulated status and an
              audit record to this application&apos;s database. It never blocks
              an IP address, changes a mailbox, restricts an account or isolates
              a device.
            </p>
          </div>
        </div>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Alerts in dataset"
          value={statsError ? '—' : (stats?.total_alerts ?? '—')}
          hint="SQL aggregate across all alerts"
          icon={ClipboardList}
          tone="info"
        />
        <StatCard
          label="High / Critical"
          value={statsError ? '—' : (stats?.high_risk_alerts ?? '—')}
          hint="Explicit approval required for containment"
          icon={TriangleAlert}
          tone="critical"
        />
        <StatCard
          label="Resolved"
          value={statsError ? '—' : (stats?.resolved_alerts ?? '—')}
          hint="Includes simulated containment outcomes"
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          label="Audit entries"
          value={statsError ? '—' : (stats?.auditEntries ?? '—')}
          hint="Persisted simulated decisions"
          icon={FlaskConical}
          tone="warning"
        />
      </div>

      <section aria-labelledby="remediation-queue-heading" className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2
              id="remediation-queue-heading"
              className="text-sm font-semibold text-slate-200"
            >
              Remediation queue
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {activeTier.description}. Pages are loaded from the API, highest
              risk first.
            </p>
          </div>

          <div
            role="group"
            aria-label="Filter the remediation queue by risk tier"
            className="flex flex-wrap gap-1.5"
          >
            {TIERS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTier(item.id)}
                aria-pressed={tier === item.id}
                className={cn(
                  'inline-flex h-8 items-center rounded-lg border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950',
                  tier === item.id
                    ? 'border-sky-400/30 bg-sky-400/10 text-sky-200'
                    : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/[0.16] hover:text-slate-200',
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <Card>
            <LoadingState
              label="Loading the remediation queue from the API…"
              className="py-20"
            />
          </Card>
        ) : error ? (
          <Card>
            <ErrorState
              title="Unable to load the remediation queue"
              error={getErrorMessage(error)}
              onRetry={() => setReloadKey((key) => key + 1)}
              className="py-16"
            />
          </Card>
        ) : queue.data.length === 0 ? (
          <Card>
            <EmptyState
              icon={Zap}
              title="No alerts in this tier"
              description={`No ${activeTier.label.toLowerCase()} alerts were returned by the backend. Choose another tier or reload the queue.`}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setReloadKey((key) => key + 1)}
                >
                  Reload queue
                </Button>
              }
              className="py-16"
            />
          </Card>
        ) : (
          <>
            <div className="space-y-4">
              {queue.data.map((alert) => (
                <RemediationCard
                  key={alert.id}
                  alert={alert}
                  onRecorded={handleRecorded}
                />
              ))}
            </div>

            <TablePagination
              page={queue.page}
              totalPages={queue.totalPages}
              total={queue.total}
              pageSize={QUEUE_PAGE_SIZE}
              onPageChange={setPage}
              label="alerts"
              className="rounded-lg border border-white/[0.06] bg-ink-900/70"
            />
          </>
        )}
      </section>

      <section aria-labelledby="remediation-audit-heading" className="space-y-4">
        <div>
          <h2
            id="remediation-audit-heading"
            className="text-sm font-semibold text-slate-200"
          >
            Backend audit log
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Every simulated decision is persisted by the API with a timestamp,
            alert ID, action and status. This table is the recorded history.
          </p>
        </div>

        {auditLoading ? (
          <Card>
            <LoadingState
              label="Loading remediation actions from the API…"
              className="py-16"
            />
          </Card>
        ) : auditError ? (
          <Card>
            <ErrorState
              title="Unable to load the remediation audit log"
              error={getErrorMessage(auditError)}
              onRetry={() => setAuditReloadKey((key) => key + 1)}
              className="py-14"
            />
          </Card>
        ) : (
          <>
            <ActionAuditLog
              entries={audit.data}
              title="Global action audit log"
              description="Simulated remediation decisions stored by the backend, newest first across every alert."
              emptyHint="No remediation actions have been recorded in the database yet. Use the queue above to record a simulated decision."
            />

            <TablePagination
              page={audit.page}
              totalPages={audit.totalPages}
              total={audit.total}
              pageSize={AUDIT_PAGE_SIZE}
              onPageChange={setAuditPage}
              label="actions"
              className="rounded-lg border border-white/[0.06] bg-ink-900/70"
            />
          </>
        )}
      </section>

      <Card className="p-4">
        <div className="flex flex-col gap-2 text-[11px] leading-relaxed text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p className="inline-flex items-start gap-2">
            <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-amber-400" />
            Simulation only. Decisions are persisted in the backend database and
            can be reviewed from the Alerts, Alert Details and Dashboard views.
          </p>
          <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-600">
            Backend audit log · UTC
          </p>
        </div>
      </Card>
    </div>
  )
}
