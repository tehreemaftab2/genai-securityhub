import Card from './Card.jsx'
import { cn } from '../../utils/cn.js'

const TONES = {
  neutral: 'border-white/10 bg-white/[0.03] text-slate-400',
  info: 'border-sky-400/20 bg-sky-400/10 text-sky-300',
  success: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
  warning: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
  critical: 'border-red-400/20 bg-red-400/10 text-red-300',
}

/**
 * Metric tile for dashboard summaries.
 */
export default function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = 'neutral',
  badge,
}) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">
          {label}
        </p>

        {Icon ? (
          <span
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-lg border',
              TONES[tone] ?? TONES.neutral,
            )}
          >
            <Icon className="size-4" strokeWidth={1.8} />
          </span>
        ) : null}
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <p className="text-3xl font-semibold tracking-tight text-white tabular-nums">
          {value}
        </p>
        {badge}
      </div>

      {hint ? <p className="mt-1.5 text-xs text-slate-500">{hint}</p> : null}
    </Card>
  )
}
