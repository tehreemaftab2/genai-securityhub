import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  CheckCircle2,
  ExternalLink,
  Link2,
  RefreshCw,
  ShieldAlert,
  Unlink,
} from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import {
  disconnectIntegration,
  getErrorMessage,
  getIntegrations,
  getOAuthAuthorizeUrl,
  syncDeviceEvents,
} from '../services/api.js'
import { formatAlertTimestamp } from '../utils/alerts.js'

const SETUP_GUIDES = {
  gmail: [
    'Create a project in Google Cloud Console and enable the Gmail API.',
    'Configure an OAuth 2.0 Consent Screen (External or Internal) with scope gmail.readonly.',
    'Create an OAuth Client ID (Web application) with redirect URI http://localhost:3000/api/integrations/gmail/callback.',
    'Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to your backend .env file and restart Sentinel AI.',
  ],
  outlook: [
    'Register an app in Microsoft Entra ID (Azure Portal) under App Registrations.',
    'Add Microsoft Graph delegated permissions: Mail.Read, offline_access, and User.Read.',
    'Set redirect URI to http://localhost:3000/api/integrations/outlook/callback and generate a client secret.',
    'Add MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET, and MICROSOFT_TENANT_ID to .env.',
  ],
  meta: [
    'Create a Meta Developer app at developers.facebook.com (Business type).',
    'Add Instagram Graph API, Facebook Pages API, and optionally WhatsApp Business Cloud API.',
    'Configure OAuth redirect URI http://localhost:3000/api/integrations/meta/callback.',
    'Add META_APP_ID, META_APP_SECRET (plus WHATSAPP_CLOUD_ACCESS_TOKEN & PHONE_NUMBER_ID if applicable) to .env.',
    'Note: App Review approval is required for accounts outside your app developer roles.',
  ],
  virustotal: [
    'Sign in to virustotal.com and open your profile → API Key.',
    'Add VIRUSTOTAL_API_KEY to your backend .env file (never expose it in frontend code).',
    'Free tier allows 4 lookups/minute and 500 lookups/day for URLs, domains, IPs, and hashes.',
  ],
  wazuh: [
    'Install Wazuh Server/Manager or run it locally via Docker / WSL2 / VM.',
    'Install the Wazuh Windows Agent on your laptop (see Device Security page for exact steps).',
    'Add WAZUH_API_URL, WAZUH_API_USER, and WAZUH_API_PASSWORD to your backend .env file.',
  ],
}

export default function ConnectedAccounts() {
  const [searchParams] = useSearchParams()
  const [integrations, setIntegrations] = useState([])
  const [loading, setLoading] = useState(true)
  const [banner, setBanner] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const data = await getIntegrations()
      setIntegrations(data)
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const connected = searchParams.get('connected')
    const error = searchParams.get('error')
    if (connected) setBanner({ type: 'success', text: `Successfully authorized ${connected}.` })
    if (error) setBanner({ type: 'error', text: error })
  }, [load, searchParams])

  async function handleConnect(id) {
    setBanner(null)
    try {
      if (id === 'wazuh') {
        const res = await syncDeviceEvents()
        setBanner({ type: res.connected ? 'success' : 'warning', text: res.message })
        load()
        return
      }
      const res = await getOAuthAuthorizeUrl(id)
      if (res.authorize_url) {
        window.location.href = res.authorize_url
      }
    } catch (err) {
      setBanner({ type: 'warning', text: getErrorMessage(err) })
    }
  }

  async function handleDisconnect(id) {
    try {
      await disconnectIntegration(id)
      setBanner({ type: 'success', text: `Disconnected ${id}.` })
      load()
    } catch (err) {
      setBanner({ type: 'error', text: getErrorMessage(err) })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Connected Accounts"
        title="Official Security Integrations"
        description="Sentinel AI focuses on 5 practical official integrations: Gmail API, Microsoft Graph (Outlook), Meta Graph API (Instagram Professional, Facebook Pages & WhatsApp Business), VirusTotal v3, and Wazuh."
        badge={
          <Badge variant="info" dot>
            Honest connection state
          </Badge>
        }
        actions={
          <Button variant="secondary" icon={RefreshCw} onClick={load} disabled={loading}>
            Refresh status
          </Button>
        }
      />

      {banner ? (
        <Card
          className={
            banner.type === 'success'
              ? 'border-emerald-400/25 bg-emerald-400/[0.05] px-4 py-3 text-xs text-emerald-200'
              : banner.type === 'warning'
                ? 'border-amber-400/25 bg-amber-400/[0.05] px-4 py-3 text-xs text-amber-200'
                : 'border-red-400/25 bg-red-500/[0.05] px-4 py-3 text-xs text-red-200'
          }
        >
          {banner.text}
        </Card>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        {integrations.map((int) => {
          const isOAuth = int.id === 'gmail' || int.id === 'outlook' || int.id === 'meta'
          const badgeVariant =
            int.connected
              ? 'success'
              : int.status === 'error'
                ? 'critical'
                : int.configured
                  ? 'info'
                  : 'warning'
          const badgeLabel =
            int.connected
              ? 'Connected'
              : int.status === 'error'
                ? 'Connection error'
                : int.configured
                  ? isOAuth
                    ? 'Ready for OAuth'
                    : 'Configured'
                  : 'Awaiting credentials'

          return (
            <Card key={int.id} className="flex flex-col overflow-hidden">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] p-5">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Link2 className="size-4 text-sky-400" />
                    <h2 className="text-sm font-semibold text-white">{int.name}</h2>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {int.account_label || 'Not connected to any live account'}
                  </p>
                </div>
                <Badge variant={badgeVariant} dot>
                  {badgeLabel}
                </Badge>
              </div>

              <div className="flex-1 space-y-4 p-5 text-xs">
                <div className="flex flex-wrap gap-1.5">
                  {(int.permissions || []).map((p) => (
                    <span
                      key={p}
                      className="rounded border border-white/[0.08] bg-white/[0.02] px-2 py-0.5 font-mono text-[10px] text-slate-400"
                    >
                      {p}
                    </span>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-3 rounded-lg border border-white/[0.06] bg-white/[0.015] p-3 text-[11px]">
                  <div>
                    <p className="text-slate-500">Last sync</p>
                    <p className="mt-0.5 font-mono text-slate-300">
                      {int.last_sync_at
                        ? `${formatAlertTimestamp(int.last_sync_at).date} ${formatAlertTimestamp(int.last_sync_at).time}`
                        : 'Never'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Items synced / lookups</p>
                    <p className="mt-0.5 font-mono text-slate-300">{int.items_synced || 0}</p>
                  </div>
                </div>

                {int.last_error ? (
                  <p className="flex items-start gap-2 rounded-lg border border-red-400/20 bg-red-500/[0.05] px-3 py-2 text-[11px] text-red-200">
                    <ShieldAlert className="mt-0.5 size-3.5 shrink-0" />
                    {int.last_error}
                  </p>
                ) : null}

                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                    Required backend environment variables
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-cyan-200/80">
                    {(int.required_env || []).join(', ')}
                  </p>
                </div>

                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                    Setup Guide
                  </p>
                  <ol className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-slate-400">
                    {(SETUP_GUIDES[int.id] || []).map((step, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="font-mono text-[10px] text-sky-400">{i + 1}.</span>
                        <span>{step}</span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 border-t border-white/[0.06] bg-white/[0.015] px-5 py-3">
                {int.connected ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    icon={Unlink}
                    onClick={() => handleDisconnect(int.id)}
                  >
                    Disconnect
                  </Button>
                ) : null}

                {isOAuth ? (
                  <Button
                    size="sm"
                    icon={ExternalLink}
                    onClick={() => handleConnect(int.id)}
                    disabled={!int.configured}
                  >
                    {int.configured ? 'Authorize via OAuth' : 'Awaiting .env credentials'}
                  </Button>
                ) : int.id === 'wazuh' ? (
                  <Button
                    size="sm"
                    icon={RefreshCw}
                    onClick={() => handleConnect('wazuh')}
                  >
                    Test &amp; Sync Wazuh
                  </Button>
                ) : (
                  <Button size="sm" variant="secondary" to="/threat-intelligence" icon={CheckCircle2}>
                    Open Threat Intel
                  </Button>
                )}
              </div>
            </Card>
          )
        })}
      </div>
    </div>
  )
}
