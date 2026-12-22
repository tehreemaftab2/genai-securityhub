import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  FileUp,
  ImageUp,
  LoaderCircle,
  Mail,
  ScanSearch,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import Badge from '../common/Badge.jsx'
import Button from '../common/Button.jsx'
import Card from '../common/Card.jsx'
import PageHeader from '../common/PageHeader.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import ScanResultPanel from './ScanResultPanel.jsx'
import {
  deleteScan,
  getErrorMessage,
  getIntegrations,
  getScans,
  scanEmlFile,
  scanScreenshotFile,
  scanText,
} from '../../services/api.js'
import { formatAlertTimestamp } from '../../utils/alerts.js'
import { cn } from '../../utils/cn.js'

export default function DomainScannerWorkspace({
  platform,
  eyebrow,
  title,
  description,
  icon: Icon,
  apiNotice,
  placeholder,
  allowEml = false,
  allowPlatformSelect = false,
  sourceOptions = [
    { value: 'manual_text', label: 'Message / Text' },
    { value: 'url', label: 'URL / Link' },
    { value: 'domain', label: 'Domain' },
    { value: 'ip', label: 'IP Address' },
    { value: 'hash', label: 'File Hash' },
    { value: 'profile_link', label: 'Profile / Page Link' },
  ],
  checksList = [],
}) {
  const [selectedPlatform, setSelectedPlatform] = useState(platform)
  const [tab, setTab] = useState('text')
  const [sourceType, setSourceType] = useState(sourceOptions[0].value)
  const [scanTitle, setScanTitle] = useState('')
  const [sender, setSender] = useState('')
  const [content, setContent] = useState('')
  const [notes, setNotes] = useState('')
  const [file, setFile] = useState(null)
  const [checkVt, setCheckVt] = useState(true)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState(null)
  const [infoMessage, setInfoMessage] = useState(null)
  const [latestResult, setLatestResult] = useState(null)

  const [history, setHistory] = useState([])
  const [integrations, setIntegrations] = useState([])

  const loadData = useCallback(async () => {
    try {
      const [scans, ints] = await Promise.all([
        getScans(allowPlatformSelect ? {} : { platform }),
        getIntegrations(),
      ])
      setHistory(scans)
      setIntegrations(ints)
    } catch {
      // ignore initial fetch error
    }
  }, [platform, allowPlatformSelect])

  useEffect(() => {
    loadData()
  }, [loadData])

  async function handleTextSubmit(e) {
    e.preventDefault()
    if (!content.trim()) {
      setError('Enter message text, email body, URL, domain, IP, or hash to analyze.')
      return
    }
    setSubmitting(true)
    setError(null)
    setInfoMessage(null)
    try {
      const res = await scanText({
        platform: selectedPlatform,
        source_type: sourceType,
        title: scanTitle.trim() || undefined,
        sender: sender.trim() || undefined,
        content: content.trim(),
        check_virustotal: checkVt,
      })
      setLatestResult(res)
      loadData()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleFileSubmit(e) {
    e.preventDefault()
    if (!file) {
      setError(tab === 'eml' ? 'Choose a .eml file first.' : 'Choose a screenshot image first.')
      return
    }
    setSubmitting(true)
    setError(null)
    setInfoMessage(null)
    try {
      if (tab === 'eml') {
        const res = await scanEmlFile(file)
        setLatestResult(res)
      } else {
        const res = await scanScreenshotFile(file, selectedPlatform, notes)
        if (res.ocr_status === 'unavailable' && !res.scan) {
          setInfoMessage(res.message)
          setLatestResult(null)
        } else {
          setLatestResult(res)
        }
      }
      setFile(null)
      loadData()
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(id) {
    try {
      await deleteScan(id)
      setHistory((prev) => prev.filter((item) => item.id !== id))
      if (latestResult?.scan?.id === id) setLatestResult(null)
    } catch (err) {
      setError(getErrorMessage(err))
    }
  }

  const relevantIntegrations = integrations.filter((i) => {
    if (platform === 'Email') return i.id === 'gmail' || i.id === 'outlook'
    if (platform === 'WhatsApp' || platform === 'Instagram' || platform === 'Facebook') return i.id === 'meta'
    return true
  })

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        badge={
          <Badge variant="info" dot>
            Real-time cross-platform correlation
          </Badge>
        }
        actions={
          <Button variant="secondary" to="/connected-accounts" icon={ShieldCheck}>
            Connected Accounts
          </Button>
        }
      />

      {apiNotice ? (
        <Card className="border-sky-400/15 bg-sky-400/[0.03] px-4 py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
            <span>{apiNotice}</span>
            <Link to="/connected-accounts" className="font-medium text-sky-400 hover:text-sky-300">
              Manage official integrations →
            </Link>
          </div>
        </Card>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,0.8fr)]">
        {/* Main Analyzer Form */}
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 border-b border-white/[0.06] p-4">
            {[
              { id: 'text', label: 'Text / URL / Indicator', icon: Send },
              ...(allowEml ? [{ id: 'eml', label: '.eml File Upload', icon: Mail }] : []),
              { id: 'screenshot', label: 'Screenshot OCR', icon: ImageUp },
            ].map((item) => {
              const TabIcon = item.icon
              const active = tab === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id)
                    setError(null)
                    setInfoMessage(null)
                    setFile(null)
                  }}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    active
                      ? 'border-sky-400/35 bg-sky-400/10 text-sky-200'
                      : 'border-white/[0.06] bg-white/[0.02] text-slate-400 hover:bg-white/[0.05] hover:text-slate-200',
                  )}
                >
                  <TabIcon className="size-3.5" />
                  {item.label}
                </button>
              )
            })}
          </div>

          <div className="p-5">
            {tab === 'text' ? (
              <form onSubmit={handleTextSubmit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  {allowPlatformSelect ? (
                    <div>
                      <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                        Source Platform
                      </label>
                      <select
                        value={selectedPlatform}
                        onChange={(e) => setSelectedPlatform(e.target.value)}
                        className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-900 px-3 text-xs text-slate-200 focus:border-sky-400/40 focus:outline-none"
                      >
                        {['Scanner', 'Email', 'Gmail', 'Outlook', 'WhatsApp', 'Instagram', 'Facebook', 'Endpoint'].map((p) => (
                          <option key={p} value={p}>{p}</option>
                        ))}
                      </select>
                    </div>
                  ) : null}

                  <div>
                    <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                      Input Type
                    </label>
                    <select
                      value={sourceType}
                      onChange={(e) => setSourceType(e.target.value)}
                      className="h-9 w-full rounded-lg border border-white/[0.08] bg-ink-900 px-3 text-xs text-slate-200 focus:border-sky-400/40 focus:outline-none"
                    >
                      {sourceOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                      Sender / Account (optional)
                    </label>
                    <input
                      type="text"
                      value={sender}
                      onChange={(e) => setSender(e.target.value)}
                      placeholder="e.g. support@suspicious-domain.xyz or @fake_handle"
                      className="h-9 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-400/40 focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                    Case Title (optional)
                  </label>
                  <input
                    type="text"
                    value={scanTitle}
                    onChange={(e) => setScanTitle(e.target.value)}
                    placeholder={`Short label for this ${selectedPlatform} submission`}
                    className="h-9 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-400/40 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                    Content / Message / Indicator to Analyze
                  </label>
                  <textarea
                    rows={6}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder={placeholder}
                    className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] p-3 text-sm text-slate-200 placeholder:text-slate-600 focus:border-sky-400/40 focus:outline-none"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-slate-400">
                  <input
                    type="checkbox"
                    checked={checkVt}
                    onChange={(e) => setCheckVt(e.target.checked)}
                    className="rounded border-white/20 bg-ink-900 text-sky-400"
                  />
                  Enrich primary URL/domain/IP/hash with VirusTotal API v3 when configured
                </label>

                <Button type="submit" icon={submitting ? LoaderCircle : ScanSearch} disabled={submitting}>
                  {submitting ? 'Analyzing & correlating…' : `Analyze ${selectedPlatform} Content`}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleFileSubmit} className="space-y-4">
                <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.14] bg-white/[0.02] px-6 py-10 text-center transition-colors hover:border-sky-400/40 hover:bg-sky-400/[0.03]">
                  <FileUp className="size-8 text-sky-400" />
                  <p className="mt-3 text-sm font-medium text-slate-200">
                    {file
                      ? file.name
                      : tab === 'eml'
                        ? 'Select a .eml email message file (max 10 MB)'
                        : 'Select a screenshot image (PNG, JPEG, WEBP, GIF — max 8 MB)'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {tab === 'eml'
                      ? 'Parsed safely in memory. Attachments are hashed (SHA-256) and never executed.'
                      : 'Processed via Gemini Vision OCR when GEMINI_API_KEY is configured.'}
                  </p>
                  <input
                    type="file"
                    accept={tab === 'eml' ? '.eml,message/rfc822' : 'image/png,image/jpeg,image/webp,image/gif'}
                    onChange={(e) => setFile(e.target.files?.[0] || null)}
                    className="sr-only"
                  />
                </label>

                {tab === 'screenshot' ? (
                  <div>
                    <label className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                      Optional visible text / context notes (used alongside or without OCR)
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Paste any extra URL or context shown in the screenshot…"
                      className="w-full rounded-lg border border-white/[0.08] bg-white/[0.03] p-3 text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-400/40 focus:outline-none"
                    />
                  </div>
                ) : null}

                <Button type="submit" icon={submitting ? LoaderCircle : ScanSearch} disabled={submitting}>
                  {submitting ? 'Processing safely…' : tab === 'eml' ? 'Parse & Analyze .eml File' : 'Run Screenshot OCR & Analyze'}
                </Button>
              </form>
            )}

            {error ? (
              <div className="mt-4 rounded-lg border border-red-400/25 bg-red-500/[0.06] px-4 py-3 text-xs text-red-200">
                {error}
              </div>
            ) : null}
            {infoMessage ? (
              <div className="mt-4 rounded-lg border border-amber-400/25 bg-amber-400/[0.06] px-4 py-3 text-xs text-amber-200">
                {infoMessage}
              </div>
            ) : null}
          </div>
        </Card>

        {/* Side Column: Integration Status + Detection Capabilities */}
        <div className="space-y-4">
          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <span className="flex size-8 items-center justify-center rounded-lg border border-sky-400/20 bg-sky-400/10 text-sky-300">
                <Icon className="size-4" />
              </span>
              <h2 className="text-sm font-semibold text-white">Detection Scope</h2>
            </div>
            <ul className="mt-3 space-y-2">
              {checksList.map((chk, idx) => (
                <li key={idx} className="flex items-start gap-2 text-xs text-slate-400">
                  <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-sky-400/70" />
                  <span>{chk}</span>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-white">Official API Status</h2>
            <div className="mt-3 space-y-2.5">
              {relevantIntegrations.map((int) => (
                <div
                  key={int.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-200">{int.name}</p>
                    <p className="text-[10px] text-slate-500">
                      {int.connected ? 'Authorized & live' : int.configured ? 'Ready for OAuth/sync' : 'Awaiting credentials in .env'}
                    </p>
                  </div>
                  <Badge variant={int.connected ? 'success' : int.configured ? 'info' : 'warning'} dot>
                    {int.connected ? 'Connected' : int.configured ? 'Configured' : 'Awaiting setup'}
                  </Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* Latest Result */}
      {latestResult ? <ScanResultPanel result={latestResult} /> : null}

      {/* Recent Scans Table */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] p-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent Observations</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              All submitted scans are stored and automatically checked for cross-platform indicator overlap.
            </p>
          </div>
          <Badge variant="neutral">{history.length} saved</Badge>
        </div>

        {history.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-slate-500">
            No scans recorded for {platform} yet. Submit a message, link, screenshot, or .eml above to analyze and correlate.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-white/[0.06] bg-white/[0.015] font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                  <th className="px-4 py-3">Scan ID</th>
                  <th className="px-4 py-3">Platform</th>
                  <th className="px-4 py-3">Title &amp; Classification</th>
                  <th className="px-4 py-3">Risk</th>
                  <th className="px-4 py-3">Correlation</th>
                  <th className="px-4 py-3">Timestamp</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.05]">
                {history.map((s) => {
                  const ts = formatAlertTimestamp(s.created_at)
                  return (
                    <tr
                      key={s.id}
                      onClick={() => setLatestResult({ scan: s, correlation: { unifiedThreat: null } })}
                      className="cursor-pointer transition-colors hover:bg-white/[0.03]"
                    >
                      <td className="px-4 py-3 font-mono text-cyan-200">{s.id}</td>
                      <td className="px-4 py-3">
                        <Badge variant="neutral">{s.platform}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <p className="max-w-[280px] truncate font-medium text-slate-200">{s.title}</p>
                        <p className="text-[10px] text-slate-500">{s.classification} · {s.indicators?.length || 0} IOCs</p>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <RiskBadge level={s.risk_level} />
                          <span className="font-mono text-[10px] text-slate-400">{s.risk_score}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        {s.unified_threat_id ? (
                          <Link
                            to={`/investigations?unified=${s.unified_threat_id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-mono text-[11px] text-amber-300 hover:text-amber-200"
                          >
                            {s.unified_threat_id} →
                          </Link>
                        ) : (
                          <span className="text-slate-500">Standalone</span>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[10px] text-slate-500">
                        {ts.date} {ts.time}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(s.id)
                          }}
                          className="rounded p-1 text-slate-500 hover:bg-red-500/10 hover:text-red-300"
                          title="Delete scan"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  )
}
