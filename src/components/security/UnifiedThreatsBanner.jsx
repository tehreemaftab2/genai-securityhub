import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, GitBranch, Network, ScanSearch } from 'lucide-react'
import Badge from '../common/Badge.jsx'
import Button from '../common/Button.jsx'
import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import { getUnifiedThreats, updateUnifiedThreatStatus } from '../../services/api.js'
import { formatAlertTimestamp } from '../../utils/alerts.js'

export default function UnifiedThreatsPanel({ compact = false, showEmpty = true }) {
  const [threats, setThreats] = useState([])
  const [expandedId, setExpandedId] = useState(null)

  const load = useCallback(async () => {
    try {
      const data = await getUnifiedThreats()
      setThreats(data)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleStatusChange(id, status) {
    try {
      const updated = await updateUnifiedThreatStatus(id, status)
      setThreats((prev) => prev.map((t) => (t.id === id ? updated : t)))
    } catch {
      // ignore
    }
  }

  if (threats.length === 0 && !showEmpty) return null

  return (
    <Card className="overflow-hidden border-amber-400/20 bg-amber-400/[0.02]">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg border border-amber-400/25 bg-amber-400/10 text-amber-300">
            <GitBranch className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">
              Unified Cross-Platform Threats
            </h2>
            <p className="text-[11px] text-slate-400">
              Correlated evidence across Email, Gmail, Outlook, WhatsApp, Instagram &amp; Facebook.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant={threats.length > 0 ? 'warning' : 'neutral'} dot={threats.length > 0}>
            {threats.length} unified {threats.length === 1 ? 'incident' : 'incidents'}
          </Badge>
          <Button variant="secondary" size="sm" to="/scanner" icon={ScanSearch}>
            Scan indicator
          </Button>
        </div>
      </div>

      {threats.length === 0 ? (
        <div className="px-5 py-6 text-xs text-slate-400">
          No cross-platform campaigns detected yet. Submit the same suspicious URL, domain, IP, or hash on two platforms (e.g., Email and WhatsApp) to see Sentinel AI automatically unify them into one incident.
        </div>
      ) : (
        <div className="divide-y divide-white/[0.06]">
          {(compact ? threats.slice(0, 3) : threats).map((threat) => {
            const expanded = expandedId === threat.id
            return (
              <div key={threat.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-amber-200">{threat.id}</span>
                      <RiskBadge level={threat.combined_risk} />
                      <Badge variant="neutral">Score {threat.risk_score}/100</Badge>
                      <Badge variant="info">{threat.confidence}% confidence</Badge>
                      {threat.platforms.map((p) => (
                        <Badge key={p} variant="warning">{p}</Badge>
                      ))}
                    </div>
                    <h3 className="mt-2 text-sm font-semibold text-white">{threat.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{threat.ai_explanation}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!compact ? (
                      <select
                        value={threat.status}
                        onChange={(e) => handleStatusChange(threat.id, e.target.value)}
                        className="h-8 rounded-lg border border-white/[0.1] bg-ink-900 px-2.5 text-xs text-slate-200 focus:border-sky-400/40 focus:outline-none"
                      >
                        {['Active', 'Investigating', 'Contained', 'Resolved'].map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    ) : null}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setExpandedId(expanded ? null : threat.id)}
                    >
                      {expanded ? 'Hide timeline' : 'Evidence & timeline'}
                    </Button>
                    <Link
                      to="/threat-graph"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 text-xs text-sky-300 hover:bg-white/[0.06]"
                    >
                      <Network className="size-3.5" />
                      Graph
                    </Link>
                  </div>
                </div>

                {expanded ? (
                  <div className="mt-4 grid gap-4 border-t border-white/[0.06] pt-4 lg:grid-cols-2">
                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                        Shared Indicator Evidence
                      </p>
                      <ul className="mt-2 space-y-1.5 text-xs">
                        {threat.shared_indicators.map((ind, i) => (
                          <li key={i} className="rounded-md border border-white/[0.06] bg-ink-900/60 px-3 py-2">
                            <p className="break-all font-mono text-[11px] text-cyan-200">{ind.value}</p>
                            <p className="mt-0.5 text-[10px] text-slate-400">
                              {ind.type.toUpperCase()} · {ind.occurrences} occurrences · {ind.platforms.join(', ')}
                            </p>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div>
                      <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                        Cross-Platform Timeline
                      </p>
                      <ol className="mt-2 space-y-1.5 text-xs">
                        {threat.timeline.map((ev, i) => {
                          const ts = formatAlertTimestamp(ev.timestamp)
                          return (
                            <li key={ev.observation_id} className="flex items-start justify-between gap-2 rounded-md border border-white/[0.06] bg-ink-900/60 px-3 py-2">
                              <div>
                                <p className="font-medium text-slate-200">
                                  {i + 1}. [{ev.platform}] {ev.title}
                                </p>
                                <p className="font-mono text-[10px] text-slate-500">
                                  {ev.observation_id} · {ts.date} {ts.time}
                                </p>
                              </div>
                              <RiskBadge level={ev.risk_level} />
                            </li>
                          )
                        })}
                      </ol>
                    </div>
                  </div>
                ) : null}
              </div>
            )
          })}
          {compact && threats.length > 3 ? (
            <div className="px-5 py-3 text-right">
              <Link
                to="/investigations"
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                View all {threats.length} unified threats
                <ArrowRight className="size-3.5" />
              </Link>
            </div>
          ) : null}
        </div>
      )}
    </Card>
  )
}
