import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ExternalLink, Globe, LoaderCircle, Search, ShieldAlert } from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import RiskBadge from '../components/common/RiskBadge.jsx'
import { getErrorMessage, lookupThreatIntel } from '../services/api.js'

export default function ThreatIntelligence() {
  const [type, setType] = useState('domain')
  const [value, setValue] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  async function handleSubmit(e) {
    e.preventDefault()
    if (!value.trim()) return
    setLoading(true)
    setError(null)
    try {
      const res = await lookupThreatIntel(type, value.trim())
      setResult(res)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Threat Intelligence"
        title="VirusTotal v3 & Local IOC Lookup"
        description="Check reputation of URLs, domains, IP addresses, and file hashes using the official VirusTotal API v3 while cross-checking all local Sentinel AI scans and unified cross-platform threats."
        badge={<Badge variant="info" dot>VirusTotal API v3</Badge>}
      />

      <Card className="p-5">
        <form onSubmit={handleSubmit} className="grid gap-3 md:grid-cols-[180px_1fr_auto]">
          <select
            value={type}
            onChange={(e) => setType(e.target.value)}
            className="h-10 rounded-lg border border-white/[0.08] bg-ink-900 px-3 text-xs text-slate-200 focus:border-sky-400/40 focus:outline-none"
          >
            <option value="domain">Domain</option>
            <option value="url">URL</option>
            <option value="ip">IP Address</option>
            <option value="hash">File Hash (SHA-256/SHA-1/MD5)</option>
          </select>
          <input
            type="text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={
              type === 'domain'
                ? 'example-phishing.xyz'
                : type === 'url'
                  ? 'https://suspicious-login.example/verify'
                  : type === 'ip'
                    ? '203.0.113.42'
                    : 'e3b0c44298fc1c149afbf4c8996fb924...'
            }
            className="h-10 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-400/40 focus:outline-none"
          />
          <Button type="submit" icon={loading ? LoaderCircle : Search} disabled={loading}>
            {loading ? 'Checking…' : 'Lookup IOC'}
          </Button>
        </form>
        {error ? (
          <p className="mt-3 rounded-lg border border-red-400/20 bg-red-500/[0.06] px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        ) : null}
      </Card>

      {result ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Globe className="size-4 text-sky-400" />
                VirusTotal Reputation
              </h2>
              <Badge
                variant={
                  result.virustotal.status === 'ok'
                    ? result.virustotal.malicious > 0
                      ? 'critical'
                      : 'success'
                    : result.virustotal.status === 'awaiting_credentials'
                      ? 'warning'
                      : 'neutral'
                }
                dot
              >
                {result.virustotal.status}
              </Badge>
            </div>

            {result.virustotal.queried ? (
              <div className="mt-4 space-y-4">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { label: 'Malicious', value: result.virustotal.malicious, cls: 'text-red-300' },
                    { label: 'Suspicious', value: result.virustotal.suspicious, cls: 'text-amber-300' },
                    { label: 'Harmless', value: result.virustotal.harmless, cls: 'text-emerald-300' },
                    { label: 'Undetected', value: result.virustotal.undetected, cls: 'text-slate-300' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
                      <p className="text-[10px] uppercase tracking-wider text-slate-500">{item.label}</p>
                      <p className={`mt-1 font-mono text-2xl font-semibold ${item.cls}`}>{item.value}</p>
                    </div>
                  ))}
                </div>
                {result.virustotal.permalink ? (
                  <a
                    href={result.virustotal.permalink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs text-sky-400 hover:text-sky-300"
                  >
                    Open full report on VirusTotal
                    <ExternalLink className="size-3.5" />
                  </a>
                ) : null}
              </div>
            ) : (
              <div className="mt-4 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] p-4 text-xs text-amber-200">
                <p>{result.virustotal.message}</p>
                <Link to="/connected-accounts" className="mt-2 inline-block font-medium text-sky-300 hover:underline">
                  View VIRUSTOTAL_API_KEY setup guide →
                </Link>
              </div>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldAlert className="size-4 text-amber-400" />
              Local Sentinel AI Cross-Check
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Matches found inside your saved scans and correlated cross-platform incidents.
            </p>
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-xs">
                <span className="text-slate-400">Matching local scans</span>
                <span className="font-mono font-semibold text-white">{result.local_matches.scans}</span>
              </div>
              {result.local_matches.unified_threats.length > 0 ? (
                <ul className="space-y-2">
                  {result.local_matches.unified_threats.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-amber-400/20 bg-amber-400/[0.05] px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <Link
                          to={`/investigations?unified=${t.id}`}
                          className="font-mono font-medium text-amber-200 hover:underline"
                        >
                          {t.id}
                        </Link>
                        <p className="truncate text-[11px] text-slate-400">
                          {t.platforms.join(' · ')}
                        </p>
                      </div>
                      <RiskBadge level={t.combined_risk} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-slate-500">
                  No correlated cross-platform threats reference this indicator yet.
                </p>
              )}
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  )
}
