import { useState } from 'react'
import { LoaderCircle, Sparkles } from 'lucide-react'
import Badge from '../common/Badge.jsx'
import Button from '../common/Button.jsx'
import Card from '../common/Card.jsx'
import { explainAlertWithAi, getErrorMessage } from '../../services/api.js'

export default function AiAlertExplanation({ alertId }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  async function handleExplain() {
    setLoading(true)
    setError(null)
    try {
      const res = await explainAlertWithAi(alertId)
      setData(res)
    } catch (err) {
      setError(getErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] p-5">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg border border-cyan-400/20 bg-cyan-400/10 text-cyan-300">
            <Sparkles className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-white">Explain with AI (RAG)</h2>
            <p className="text-[11px] text-slate-500">
              On-demand explanation grounded in playbooks, incident context, and correlated threats.
            </p>
          </div>
        </div>
        <Button size="sm" icon={loading ? LoaderCircle : Sparkles} onClick={handleExplain} disabled={loading}>
          {loading ? 'Analyzing…' : data ? 'Regenerate' : 'Explain with AI'}
        </Button>
      </div>

      {error ? (
        <p className="p-5 text-xs text-red-300">{error}</p>
      ) : data ? (
        <div className="space-y-4 p-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={data.generated_by === 'gemini' ? 'brand' : 'warning'} dot>
              {data.generated_by === 'gemini' ? 'Gemini AI' : 'Fallback Mode'}
            </Badge>
            <Badge variant="neutral">
              Confidence: {data.confidence_label} ({Math.round((data.confidence || 0) * 100)}%)
            </Badge>
          </div>
          <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-200">{data.answer}</p>
          {data.sources?.length > 0 ? (
            <ul className="space-y-1.5 border-t border-white/[0.06] pt-3">
              {data.sources.map((src, i) => (
                <li key={src.doc_id} className="text-[11px] text-slate-400">
                  <span className="font-mono text-cyan-200">[S{i + 1}]</span> {src.title}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : (
        <p className="p-5 text-xs text-slate-500">
          Click <strong className="text-slate-300">Explain with AI</strong> to generate a grounded investigation narrative for {alertId}.
        </p>
      )}
    </Card>
  )
}
