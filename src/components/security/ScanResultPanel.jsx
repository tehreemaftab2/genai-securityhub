import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  Link2,
  MailCheck,
  Paperclip,
  ShieldAlert,
  Sparkles,
} from 'lucide-react'
import Badge from '../common/Badge.jsx'
import Button from '../common/Button.jsx'
import Card from '../common/Card.jsx'
import RiskBadge from '../common/RiskBadge.jsx'

export default function ScanResultPanel({ result }) {
  if (!result?.scan) return null
  const { scan, correlation } = result
  const unified = correlation?.unifiedThreat || null

  const verdictVariant =
    scan.verdict === 'Confirmed Malicious'
      ? 'critical'
      : scan.verdict === 'Suspicious'
        ? 'warning'
        : scan.verdict === 'Unverified'
          ? 'info'
          : 'success'

  return (
    <Card className="overflow-hidden border-sky-400/20">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] bg-white/[0.015] p-5">
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-sky-400/80">
            Scan Result · {scan.id} · {scan.platform}
          </p>
          <h3 className="mt-1 text-base font-semibold text-white">{scan.title}</h3>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <RiskBadge level={scan.risk_level} />
            <Badge variant={verdictVariant} dot>
              {scan.verdict}
            </Badge>
            <Badge variant="neutral">{scan.classification}</Badge>
            <Badge variant={scan.ai_mode === 'gemini' ? 'brand' : 'neutral'}>
              {scan.ai_mode === 'gemini' ? 'Gemini AI' : 'Deterministic Engine'}
            </Badge>
          </div>
        </div>
        <div className="text-right">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
            Risk Score
          </p>
          <p className="text-3xl font-semibold tracking-tight text-white">
            {scan.risk_score}
            <span className="ml-1 text-xs font-normal text-slate-500">/100</span>
          </p>
          <p className="font-mono text-[10px] text-slate-400">
            Confidence {scan.confidence}%
          </p>
        </div>
      </div>

      <div className="space-y-5 p-5">
        {/* AI Explanation */}
        <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
          <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-cyan-300">
            <Sparkles className="size-3.5" />
            Explanation &amp; Evidence Summary
          </p>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            {scan.explanation}
          </p>
        </div>

        {/* Cross-platform Correlation Alert */}
        {unified ? (
          <div className="rounded-lg border border-amber-400/25 bg-amber-400/[0.06] p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-amber-300">
                  <GitBranch className="size-3.5" />
                  {correlation.created
                    ? 'New Unified Cross-Platform Threat Created'
                    : 'Matched Existing Unified Threat'}
                </p>
                <p className="mt-1 text-sm font-semibold text-white">
                  {unified.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                  {unified.ai_explanation}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {unified.platforms.map((p) => (
                    <Badge key={p} variant="warning">
                      {p}
                    </Badge>
                  ))}
                  <Badge variant="neutral">
                    {unified.observation_ids.length} observations
                  </Badge>
                  <Badge variant="neutral">
                    {unified.confidence}% correlation confidence
                  </Badge>
                </div>
              </div>
              <Button
                to={`/investigations?unified=${unified.id}`}
                size="sm"
                iconRight={ArrowRight}
              >
                Open Unified Incident
              </Button>
            </div>
          </div>
        ) : null}

        {/* Email Auth Headers (when .eml analyzed) */}
        {scan.email_auth ? (
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
              <MailCheck className="size-3.5 text-sky-400" />
              Email Header Forensics (SPF / DKIM / DMARC)
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {['spf', 'dkim', 'dmarc'].map((k) => {
                const val = scan.email_auth[k] || 'not present'
                const variant =
                  val === 'pass' ? 'success' : val === 'fail' || val === 'softfail' ? 'critical' : 'neutral'
                return (
                  <div
                    key={k}
                    className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-ink-900/60 px-3 py-2"
                  >
                    <span className="font-mono text-[11px] uppercase text-slate-400">{k}</span>
                    <Badge variant={variant}>{val}</Badge>
                  </div>
                )
              })}
            </div>
            <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-2">
              <div>
                <dt className="text-slate-500">From</dt>
                <dd className="break-all font-mono text-[11px] text-slate-200">{scan.email_auth.from || '—'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Reply-To</dt>
                <dd className="break-all font-mono text-[11px] text-slate-200">{scan.email_auth.reply_to || '—'}</dd>
              </div>
            </dl>
            {scan.email_auth.spoofing_reasons?.length > 0 ? (
              <ul className="mt-3 space-y-1">
                {scan.email_auth.spoofing_reasons.map((r, i) => (
                  <li key={i} className="flex items-start gap-2 text-xs text-red-300">
                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                    <span>{r}</span>
                  </li>
                ))}
              </ul>
            ) : null}
            {scan.email_auth.attachments?.length > 0 ? (
              <div className="mt-3 border-t border-white/[0.06] pt-3">
                <p className="mb-2 flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                  <Paperclip className="size-3.5" />
                  Attachments inspected safely (never executed)
                </p>
                <ul className="space-y-1.5">
                  {scan.email_auth.attachments.map((att, idx) => (
                    <li
                      key={idx}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-white/[0.06] bg-ink-900/50 px-3 py-1.5 text-[11px]"
                    >
                      <span className="font-mono text-slate-200">{att.filename}</span>
                      <span className="font-mono text-[10px] text-slate-500">
                        SHA-256: {att.sha256?.slice(0, 16)}…
                      </span>
                      <Badge variant={att.risky ? 'critical' : 'neutral'}>
                        {att.risky ? 'Risky type' : 'Standard'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Signals & Indicators */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
              Detection Reasons ({scan.signals?.length || 0})
            </p>
            {scan.signals?.length > 0 ? (
              <ul className="mt-3 space-y-2.5">
                {scan.signals.map((sig, i) => (
                  <li key={i} className="rounded-md border border-white/[0.05] bg-ink-900/50 p-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-200">{sig.label}</span>
                      <RiskBadge level={sig.severity} />
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-slate-500">{sig.evidence}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                No suspicious heuristic signals triggered on this submission.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-4">
            <p className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-slate-400">
              <Link2 className="size-3.5 text-sky-400" />
              Extracted Indicators ({scan.indicators?.length || 0})
            </p>
            {scan.indicators?.length > 0 ? (
              <ul className="mt-3 max-h-60 space-y-2 overflow-y-auto pr-1">
                {scan.indicators.map((ind, i) => (
                  <li
                    key={i}
                    className="flex items-start justify-between gap-2 rounded-md border border-white/[0.05] bg-ink-900/50 p-2.5"
                  >
                    <div className="min-w-0">
                      <p className="break-all font-mono text-[11px] text-cyan-200">{ind.value}</p>
                      <p className="mt-0.5 text-[10px] text-slate-500">
                        {ind.type.toUpperCase()} {ind.reason ? `· ${ind.reason}` : ''}
                      </p>
                    </div>
                    <Badge variant={ind.suspicious ? 'warning' : 'neutral'}>
                      {ind.suspicious ? 'Suspicious' : 'Unverified'}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-xs text-slate-500">No URLs, domains, IPs, hashes, or sender indicators extracted.</p>
            )}
          </div>
        </div>

        {/* VirusTotal summary if queried */}
        {scan.vt_summary ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-xs">
            <span className="flex items-center gap-2 text-slate-300">
              <ShieldAlert className="size-4 text-sky-400" />
              VirusTotal v3 Lookup: {scan.vt_summary.detail || 'Checked'}
            </span>
            <Link to="/threat-intelligence" className="text-sky-400 hover:text-sky-300">
              Open Threat Intelligence →
            </Link>
          </div>
        ) : null}

        {/* Recommended protective steps */}
        <div className="rounded-lg border border-emerald-400/15 bg-emerald-400/[0.03] p-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-emerald-300">
            Recommended Protective Steps
          </p>
          <ul className="mt-2 space-y-1.5">
            {(scan.recommendations || []).map((rec, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-slate-300">
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-emerald-400" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  )
}
