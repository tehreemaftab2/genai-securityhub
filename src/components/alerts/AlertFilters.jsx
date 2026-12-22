import { Search, X } from 'lucide-react'
import Badge from '../common/Badge.jsx'
import { cn } from '../../utils/cn.js'

export const QUICK_FILTERS = [
  { id: 'all', label: 'All Alerts' },
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
  { id: 'medium', label: 'Medium' },
  { id: 'low', label: 'Low' },
  { id: 'resolved', label: 'Resolved' },
]

export const STATUS_OPTIONS = [
  'Open',
  'Investigating',
  'Resolved',
  'Auto-Resolved',
  'Blocked (Simulated)',
]

export const CHANNEL_OPTIONS = [
  'Email',
  'WhatsApp',
  'Identity',
  'Network',
  'Cloud',
  'Endpoint',
]

const QUICK_RISK = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

/**
 * Converts the queue controls into the exact backend query parameters. The
 * quick pills are shortcuts that resolve to one risk level (or Resolved status)
 * while the selects allow any combination of status and channel.
 */
export function buildAlertParams({
  quickFilter = 'all',
  statusFilter = 'all',
  channelFilter = 'all',
  search = '',
} = {}) {
  const params = {}

  if (QUICK_RISK[quickFilter]) params.risk_level = QUICK_RISK[quickFilter]
  if (quickFilter === 'resolved') params.status = 'Resolved'
  else if (statusFilter !== 'all') params.status = statusFilter

  if (channelFilter !== 'all') params.channel = channelFilter

  const term = search.trim()
  if (term) params.search = term

  return params
}

function Select({ label, value, onChange, options, allLabel }) {
  return (
    <label className="flex items-center gap-2 text-[11px] text-slate-500">
      <span className="shrink-0 font-mono uppercase tracking-[0.12em]">
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-9 min-w-[8.5rem] rounded-lg border border-white/[0.07] bg-ink-900 px-2.5 text-xs text-slate-200 transition-colors hover:border-white/[0.12] focus:border-sky-400/40 focus:outline-none focus:ring-2 focus:ring-sky-400/10"
      >
        <option value="all">{allLabel}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  )
}

/**
 * Search + risk/status/channel controls shared by the dashboard and alert
 * queue. All values are applied by the backend, never by loading the full
 * 1,000-record dataset into the browser.
 */
export default function AlertFilters({
  quickFilter,
  onQuickFilterChange,
  statusFilter,
  onStatusFilterChange,
  channelFilter,
  onChannelFilterChange,
  query,
  onQueryChange,
  onClear,
  counts = {},
  total = null,
  matching = null,
  disabled = false,
}) {
  const hasFilters =
    quickFilter !== 'all' ||
    statusFilter !== 'all' ||
    channelFilter !== 'all' ||
    query.trim() !== ''

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div
          role="group"
          aria-label="Alert quick filters"
          className="flex flex-wrap gap-1.5"
        >
          {QUICK_FILTERS.map((filter) => {
            const isActive = quickFilter === filter.id

            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => onQuickFilterChange(filter.id)}
                aria-pressed={isActive}
                disabled={disabled}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60',
                  isActive
                    ? 'border-sky-400/30 bg-sky-400/10 text-sky-200'
                    : 'border-white/[0.07] bg-white/[0.02] text-slate-400 hover:border-white/[0.14] hover:bg-white/[0.04] hover:text-slate-200',
                )}
              >
                {filter.label}
                {counts[filter.id] !== undefined ? (
                  <span
                    className={cn(
                      'rounded-full px-1.5 py-0.5 font-mono text-[10px] leading-none',
                      isActive
                        ? 'bg-sky-400/15 text-sky-200'
                        : 'bg-white/[0.04] text-slate-500',
                    )}
                  >
                    {counts[filter.id]}
                  </span>
                ) : null}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            label="Status"
            value={statusFilter}
            onChange={onStatusFilterChange}
            options={STATUS_OPTIONS}
            allLabel="All statuses"
          />
          <Select
            label="Channel"
            value={channelFilter}
            onChange={onChannelFilterChange}
            options={CHANNEL_OPTIONS}
            allLabel="All channels"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-md">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-slate-500"
          />
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="Search ID, title, attacker, victim, source or channel…"
            aria-label="Search alerts"
            disabled={disabled}
            className="h-9 w-full rounded-lg border border-white/[0.07] bg-white/[0.03] pl-9 pr-9 text-xs text-slate-200 placeholder:text-slate-500 transition-colors duration-150 hover:border-white/[0.12] focus:border-sky-400/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-sky-400/10 disabled:cursor-not-allowed disabled:opacity-60 [&::-webkit-search-cancel-button]:hidden"
          />
          {query ? (
            <button
              type="button"
              onClick={() => onQueryChange('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded text-slate-500 transition-colors hover:bg-white/[0.06] hover:text-slate-200"
            >
              <X className="size-3" />
            </button>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          {matching !== null ? (
            <Badge variant="neutral">
              {matching}
              {total !== null ? ` of ${total}` : ''} matching
            </Badge>
          ) : null}
          {hasFilters ? (
            <button
              type="button"
              onClick={onClear}
              className="text-[11px] text-slate-500 transition-colors hover:text-slate-200"
            >
              Clear filters
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
