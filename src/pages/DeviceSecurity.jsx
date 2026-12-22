import { useCallback, useEffect, useState } from 'react'
import { Laptop, RefreshCw, ShieldAlert, Terminal } from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import RiskBadge from '../components/common/RiskBadge.jsx'
import { getDeviceEvents, getErrorMessage, syncDeviceEvents } from '../services/api.js'

export default function DeviceSecurity() {
  const [state, setState] = useState(null)
  const [syncing, setSyncing] = useState(false)
  const [msg, setMsg] = useState(null)

  const load = useCallback(async () => {
    try {
      const data = await getDeviceEvents()
      setState(data)
    } catch (err) {
      setMsg(getErrorMessage(err))
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleSync() {
    setSyncing(true)
    setMsg(null)
    try {
      const res = await syncDeviceEvents()
      setMsg(res.message)
      load()
    } catch (err) {
      setMsg(getErrorMessage(err))
    } finally {
      setSyncing(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Device Security"
        title="Wazuh Endpoint Monitoring"
        description="Authorized host security telemetry for suspicious logins, failed authentication attempts, malware indicators, and endpoint alerts via the official Wazuh Manager API."
        badge={
          <Badge variant={state?.connected ? 'success' : 'warning'} dot>
            {state?.connected ? 'Wazuh Connected' : 'Agent Not Connected'}
          </Badge>
        }
        actions={
          <Button icon={RefreshCw} onClick={handleSync} disabled={syncing}>
            {syncing ? 'Syncing…' : 'Sync Wazuh Events'}
          </Button>
        }
      />

      {!state?.connected ? (
        <Card className="border-amber-400/20 bg-amber-400/[0.04] p-5">
          <div className="flex items-start gap-3">
            <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-300" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                This device is NOT currently monitored
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/80">
                Sentinel AI never claims live endpoint monitoring until a Wazuh agent is installed, registered with your Wazuh Manager, and connected through backend environment variables.
              </p>
              {msg ? <p className="mt-2 font-mono text-[11px] text-amber-200">{msg}</p> : null}
            </div>
          </div>
        </Card>
      ) : msg ? (
        <Card className="border-emerald-400/20 bg-emerald-400/[0.04] px-4 py-3 text-xs text-emerald-200">
          {msg}
        </Card>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between border-b border-white/[0.06] p-5">
            <div>
              <h2 className="text-sm font-semibold text-white">Endpoint Security Events</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Failed auth, suspicious logins, malware detections &amp; host integrity events.
              </p>
            </div>
            <Badge variant="neutral">{state?.events?.length || 0} events</Badge>
          </div>
          {!state?.events?.length ? (
            <div className="px-6 py-12 text-center text-xs text-slate-500">
              No Wazuh endpoint events ingested yet. Follow the Windows setup guide to install the agent and connect your Wazuh Manager API.
            </div>
          ) : (
            <div className="divide-y divide-white/[0.05]">
              {state.events.map((ev) => (
                <div key={ev.id} className="flex items-start justify-between gap-3 p-4 text-xs">
                  <div>
                    <p className="font-medium text-slate-200">{ev.title}</p>
                    <p className="mt-1 text-slate-400">{ev.description}</p>
                    <p className="mt-1 font-mono text-[10px] text-slate-500">
                      {ev.agent_name} · Rule {ev.rule_id} (Level {ev.rule_level}) · {ev.timestamp}
                    </p>
                  </div>
                  <RiskBadge level={ev.severity} />
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <div className="flex items-center gap-2">
            <Terminal className="size-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-white">Windows Laptop Setup Guide (Wazuh Agent)</h2>
          </div>
          <ol className="mt-4 space-y-3 text-xs leading-relaxed text-slate-400">
            <li>
              <strong className="text-slate-200">1. Deploy Wazuh Manager</strong> — Run Wazuh Manager on a local VM, WSL2, or Docker Desktop using the official Wazuh quickstart (`wazuh-docker`).
            </li>
            <li>
              <strong className="text-slate-200">2. Download Official Windows Agent</strong> — Install `wazuh-agent-4.x.x-1.msi` from `documentation.wazuh.com` using Administrator PowerShell:
              <pre className="mt-1.5 overflow-x-auto rounded-lg border border-white/[0.06] bg-ink-950 p-2.5 font-mono text-[10px] text-cyan-200">
{`msiexec.exe /i wazuh-agent.msi /q WAZUH_MANAGER="YOUR_MANAGER_IP" WAZUH_AGENT_NAME="MyWindowsLaptop"`}
              </pre>
            </li>
            <li>
              <strong className="text-slate-200">3. Start the Windows Service</strong>
              <pre className="mt-1.5 overflow-x-auto rounded-lg border border-white/[0.06] bg-ink-950 p-2.5 font-mono text-[10px] text-cyan-200">
{`NET START WazuhSvc`}
              </pre>
            </li>
            <li>
              <strong className="text-slate-200">4. Connect Sentinel AI Backend</strong> — Add these variables to your `.env` file and click <strong>Sync Wazuh Events</strong>:
              <pre className="mt-1.5 overflow-x-auto rounded-lg border border-white/[0.06] bg-ink-950 p-2.5 font-mono text-[10px] text-cyan-200">
{`WAZUH_API_URL=https://127.0.0.1:55000
WAZUH_API_USER=wazuh-wui
WAZUH_API_PASSWORD=your-password`}
              </pre>
            </li>
          </ol>
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] text-slate-400">
            <Laptop className="size-4 text-sky-400" />
            <span>Only monitor endpoints you own or have explicit written authorization to administer.</span>
          </div>
        </Card>
      </div>
    </div>
  )
}
