import { useCallback, useEffect, useState } from 'react'
import { LoaderCircle, RefreshCw, Send, Sparkles, Trash2 } from 'lucide-react'
import Badge from '../components/common/Badge.jsx'
import Button from '../components/common/Button.jsx'
import Card from '../components/common/Card.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import { askAiAssistant, getAiStatus, getErrorMessage } from '../services/api.js'

const SUGGESTIONS = [
  'How should I respond to a phishing email with failed DMARC?',
  'Explain alert ALT-1001 and recommended containment steps.',
  'How does Sentinel AI correlate threats across Gmail, WhatsApp, and Instagram?',
  'What are common WhatsApp OTP and prize scam indicators?',
  'How do I triage a failed login alert from Wazuh?',
]

export default function AiAssistant() {
  const [status, setStatus] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)

  const loadStatus = useCallback(async () => {
    try {
      const data = await getAiStatus()
      setStatus(data)
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => {
    loadStatus()
  }, [loadStatus])

  async function submitQuestion(text) {
    const q = (text ?? input).trim()
    if (!q || sending) return
    setInput('')
    setError(null)
    setSending(true)
    setMessages((prev) => [...prev, { role: 'user', text: q }])
    try {
      const res = await askAiAssistant(q, 5)
      setMessages((prev) => [...prev, { role: 'assistant', ...res }])
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AI Security Assistant"
        title="Grounded RAG Workspace"
        description="Ask cybersecurity questions grounded in Sentinel AI playbooks, alerts, Part 6A incidents, and unified cross-platform threats with exact source citations."
        badge={
          <Badge variant={status?.gemini_configured ? 'success' : 'warning'} dot>
            {status?.gemini_configured ? `Gemini Live · ${status.configured_model}` : 'Deterministic Fallback'}
          </Badge>
        }
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={loadStatus}>
              Refresh status
            </Button>
            <Button variant="secondary" icon={Trash2} onClick={() => setMessages([])} disabled={messages.length === 0}>
              Clear chat
            </Button>
          </>
        }
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,0.75fr)]">
        <Card className="flex min-h-[540px] flex-col overflow-hidden">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="py-10 text-center">
                <span className="mx-auto flex size-11 items-center justify-center rounded-xl border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
                  <Sparkles className="size-5" />
                </span>
                <h2 className="mt-4 text-sm font-semibold text-white">
                  Ask Sentinel AI about threats, playbooks, or incidents
                </h2>
                <p className="mx-auto mt-1 max-w-md text-xs text-slate-500">
                  All answers stay strictly read-only and cite retrieved knowledge base docs, alerts, or correlated incidents.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => submitQuestion(s)}
                      className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-left text-[11px] text-slate-300 transition-colors hover:border-sky-400/30 hover:bg-sky-400/[0.06]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m, idx) =>
                m.role === 'user' ? (
                  <div key={idx} className="flex justify-end">
                    <div className="max-w-[82%] rounded-xl border border-sky-400/25 bg-sky-400/10 px-4 py-2.5 text-xs text-white">
                      {m.text}
                    </div>
                  </div>
                ) : (
                  <div key={idx} className="space-y-3 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={m.generated_by === 'gemini' ? 'brand' : 'warning'} dot>
                        {m.generated_by === 'gemini' ? 'Gemini AI' : 'Fallback Mode'}
                      </Badge>
                      <Badge variant="neutral">
                        Confidence: {m.confidence_label} ({Math.round((m.confidence || 0) * 100)}%)
                      </Badge>
                      <Badge variant="neutral">Read-only</Badge>
                    </div>
                    <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-200">{m.answer}</p>
                    {m.sources?.length > 0 ? (
                      <div className="border-t border-white/[0.06] pt-3">
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
                          Retrieved Citations ({m.sources.length})
                        </p>
                        <ul className="mt-2 space-y-1.5">
                          {m.sources.map((src, i) => (
                            <li
                              key={src.doc_id}
                              className="rounded-md border border-white/[0.05] bg-ink-900/60 px-3 py-2 text-[11px]"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-cyan-200">
                                  [S{i + 1}] {src.title}
                                </span>
                                <span className="font-mono text-[10px] text-slate-500">
                                  {src.doc_type} · {src.score}
                                </span>
                              </div>
                              <p className="mt-1 text-slate-400">{src.snippet}</p>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                ),
              )
            )}
            {sending ? (
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <LoaderCircle className="size-4 animate-spin text-sky-400" />
                Retrieving sources and synthesizing response…
              </div>
            ) : null}
            {error ? (
              <div className="rounded-lg border border-red-400/20 bg-red-500/[0.06] px-4 py-2.5 text-xs text-red-200">
                {error}
              </div>
            ) : null}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault()
              submitQuestion()
            }}
            className="flex items-center gap-2 border-t border-white/[0.06] bg-ink-900/70 p-4"
          >
            <input
              type="text"
              value={input}
              maxLength={1000}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about phishing, BEC, ALT-1001, unified threats, or Wazuh alerts…"
              className="h-10 flex-1 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-400/40 focus:outline-none"
            />
            <Button type="submit" icon={Send} disabled={sending || !input.trim()}>
              Send
            </Button>
          </form>
        </Card>

        <Card className="h-fit space-y-4 p-5">
          <h2 className="text-sm font-semibold text-white">AI Engine Status</h2>
          <dl className="space-y-2.5 text-xs">
            <div className="flex justify-between">
              <dt className="text-slate-500">Generation Mode</dt>
              <dd className="font-mono text-slate-200">{status?.generation_mode || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Configured Model</dt>
              <dd className="font-mono text-slate-200">{status?.configured_model || '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Playbook Docs</dt>
              <dd className="font-mono text-slate-200">{status?.totals?.knowledge_docs ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Alerts Indexed</dt>
              <dd className="font-mono text-slate-200">{status?.totals?.alerts ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Part 6A Incidents</dt>
              <dd className="font-mono text-slate-200">{status?.totals?.incidents ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Unified Threats</dt>
              <dd className="font-mono text-amber-300">{status?.totals?.unified_threats ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Saved Scans</dt>
              <dd className="font-mono text-slate-200">{status?.totals?.scans ?? '—'}</dd>
            </div>
          </dl>
          <p className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-[11px] leading-relaxed text-slate-400">
            {status?.notice || 'Loading status…'}
          </p>
        </Card>
      </div>
    </div>
  )
}
