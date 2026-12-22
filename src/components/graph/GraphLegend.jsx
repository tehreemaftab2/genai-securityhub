import { ShieldAlert, UserRound, UserX } from 'lucide-react'

const LEGEND_ITEMS = [
  {
    key: 'attacker',
    label: 'Attacker',
    icon: UserX,
    swatch: 'border-red-400/60 bg-red-500/15 text-red-300',
  },
  {
    key: 'victim',
    label: 'Victim',
    icon: UserRound,
    swatch: 'border-sky-400/60 bg-sky-500/15 text-sky-300',
  },
  {
    key: 'alert',
    label: 'Alert event',
    icon: ShieldAlert,
    swatch: 'border-white/20 bg-white/[0.06] text-slate-300',
  },
]

/**
 * Compact graph legend plus an optional one-line coverage summary.
 */
export default function GraphLegend({ stats, className }) {
  return (
    <div
      className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${className ?? ''}`}
    >
      <ul className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {LEGEND_ITEMS.map((item) => (
          <li
            key={item.key}
            className="inline-flex items-center gap-2 text-[11px] text-slate-400"
          >
            <span
              className={`flex size-5 items-center justify-center rounded-full border ${item.swatch}`}
            >
              <item.icon className="size-3" strokeWidth={1.9} />
            </span>
            {item.label}
          </li>
        ))}

        <li className="inline-flex items-center gap-2 text-[11px] text-slate-400">
          <span className="flex w-6 items-center">
            <span className="h-px w-full bg-gradient-to-r from-cyan-400/80 via-cyan-400/40 to-transparent" />
          </span>
          Relationship
        </li>
      </ul>

      {stats ? (
        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-slate-500">
          {stats.attackers} attackers · {stats.victims} victims ·{' '}
          {stats.alerts} alerts · {stats.groups} groups
        </p>
      ) : null}
    </div>
  )
}
