import { useCallback, useEffect, useState } from 'react'
import { LogOut, Save, ShieldCheck, Trash2, UserCheck } from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import {
  getAuditLogs,
  getCurrentUser,
  getErrorMessage,
  getSettings,
  loginAccount,
  logoutAccount,
  pruneRetention,
  registerAccount,
  updateSettings,
} from '../services/api.js'
import { formatAlertTimestamp } from '../utils/alerts.js'

export default function SettingsPage() {
  const [settings, setSettings] = useState(null)
  const [auditLogs, setAuditLogs] = useState([])
  const [user, setUser] = useState(null)
  const [authMode, setAuthMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState(null)

  const load = useCallback(async () => {
    try {
      const [s, logs, me] = await Promise.all([getSettings(), getAuditLogs(), getCurrentUser()])
      setSettings(s)
      setAuditLogs(logs)
      setUser(me.user)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleSaveSettings(e) {
    e.preventDefault()
    try {
      const updated = await updateSettings({
        retention_days: Number(settings.retention_days),
        correlation_min_confidence: Number(settings.correlation_min_confidence),
        notify_critical: Boolean(settings.notify_critical),
        notify_cross_platform: Boolean(settings.notify_cross_platform),
        timezone: settings.timezone,
      })
      setSettings(updated)
      setMsg('Settings saved successfully.')
      load()
    } catch (err) {
      setMsg(getErrorMessage(err))
    }
  }

  async function handlePrune() {
    try {
      const res = await pruneRetention()
      setMsg(`Retention policy applied: pruned ${res.pruned} old scan(s).`)
      load()
    } catch (err) {
      setMsg(getErrorMessage(err))
    }
  }

  async function handleAuth(e) {
    e.preventDefault()
    setMsg(null)
    try {
      const res =
        authMode === 'login'
          ? await loginAccount(email, password)
          : await registerAccount(name, email, password)
      setUser(res.user)
      setPassword('')
      setMsg(authMode === 'login' ? `Signed in as ${res.user.email}.` : 'Account created and signed in.')
      load()
    } catch (err) {
      setMsg(getErrorMessage(err))
    }
  }

  function handleLogout() {
    logoutAccount()
    setUser(null)
    setMsg('Signed out.')
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace Configuration"
        title="Settings, Auth & Audit Logs"
        description="Manage analyst authentication, cross-platform correlation thresholds, data-retention controls, and full platform audit trails."
        badge={<Badge variant="info" dot>RBAC &amp; Audit Enabled</Badge>}
      />

      {msg ? (
        <Card className="border-sky-400/20 bg-sky-400/[0.04] px-4 py-3 text-xs text-sky-200">{msg}</Card>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Settings Form */}
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">Security &amp; Retention Policy</h2>
          </div>
          {settings ? (
            <form onSubmit={handleSaveSettings} className="mt-4 space-y-4 text-xs">
              <div>
                <label className="mb-1 block text-slate-400">Scan Retention (days)</label>
                <input
                  type="number"
                  min={7}
                  max={730}
                  value={settings.retention_days}
                  onChange={(e) => setSettings({ ...settings, retention_days: e.target.value })}
                  className="h-9 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-slate-200 focus:border-sky-400/40 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-slate-400">
                  Minimum Correlation Confidence ({settings.correlation_min_confidence}%)
                </label>
                <input
                  type="range"
                  min={50}
                  max={95}
                  value={settings.correlation_min_confidence}
                  onChange={(e) => setSettings({ ...settings, correlation_min_confidence: Number(e.target.value) })}
                  className="w-full accent-sky-400"
                />
              </div>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={settings.notify_cross_platform}
                  onChange={(e) => setSettings({ ...settings, notify_cross_platform: e.target.checked })}
                />
                Flag cross-platform unified threats prominently
              </label>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={settings.notify_critical}
                  onChange={(e) => setSettings({ ...settings, notify_critical: e.target.checked })}
                />
                Highlight Critical severity findings in dashboards
              </label>
              <div className="flex flex-wrap gap-2 pt-2">
                <Button type="submit" icon={Save} size="sm">
                  Save Settings
                </Button>
                <Button type="button" variant="secondary" icon={Trash2} size="sm" onClick={handlePrune}>
                  Prune Expired Scans
                </Button>
              </div>
            </form>
          ) : null}
        </Card>

        {/* Auth Card */}
        <Card className="p-5">
          <div className="flex items-center gap-2">
            <UserCheck className="size-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">Analyst Authentication</h2>
          </div>
          {user ? (
            <div className="mt-4 space-y-3 text-xs">
              <div className="rounded-lg border border-emerald-400/20 bg-emerald-400/[0.04] p-4">
                <p className="font-medium text-white">{user.name}</p>
                <p className="font-mono text-slate-400">{user.email}</p>
                <Badge variant="success" className="mt-2">{user.role}</Badge>
              </div>
              <Button variant="secondary" size="sm" icon={LogOut} onClick={handleLogout}>
                Sign out
              </Button>
            </div>
          ) : (
            <form onSubmit={handleAuth} className="mt-4 space-y-3 text-xs">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAuthMode('login')}
                  className={`rounded-md px-3 py-1 ${authMode === 'login' ? 'bg-sky-400/15 text-sky-200' : 'text-slate-400'}`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => setAuthMode('register')}
                  className={`rounded-md px-3 py-1 ${authMode === 'register' ? 'bg-sky-400/15 text-sky-200' : 'text-slate-400'}`}
                >
                  Register
                </button>
              </div>
              {authMode === 'register' ? (
                <input
                  type="text"
                  required
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-9 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-slate-200"
                />
              ) : null}
              <input
                type="email"
                required
                placeholder="analyst@sentinel.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-slate-200"
              />
              <input
                type="password"
                required
                placeholder="Password (min 8 chars for register)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-9 w-full rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-slate-200"
              />
              <Button type="submit" size="sm">
                {authMode === 'login' ? 'Sign In' : 'Create Analyst Account'}
              </Button>
            </form>
          )}
        </Card>
      </div>

      {/* Audit Logs */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-white/[0.06] p-5">
          <div>
            <h2 className="text-sm font-semibold text-white">Security Audit Log</h2>
            <p className="mt-0.5 text-xs text-slate-500">All authentication, scanning, lookup, OAuth, and config actions.</p>
          </div>
          <Badge variant="neutral">{auditLogs.length} entries</Badge>
        </div>
        <div className="max-h-96 overflow-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.06] bg-white/[0.015] font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Actor</th>
                <th className="px-4 py-2.5">Action</th>
                <th className="px-4 py-2.5">Resource</th>
                <th className="px-4 py-2.5">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {auditLogs.slice(0, 60).map((log) => {
                const ts = formatAlertTimestamp(log.timestamp)
                return (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="whitespace-nowrap px-4 py-2 font-mono text-[10px] text-slate-500">
                      {ts.date} {ts.time}
                    </td>
                    <td className="px-4 py-2 font-mono text-[11px] text-slate-300">{log.actor}</td>
                    <td className="px-4 py-2"><Badge variant="neutral">{log.action}</Badge></td>
                    <td className="px-4 py-2 font-mono text-[11px] text-cyan-200">{log.resource}</td>
                    <td className="px-4 py-2 text-slate-400">{log.detail}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
