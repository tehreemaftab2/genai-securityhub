import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '../../utils/cn.js'

/**
 * Compact pagination footer for paged tables.
 *
 * It is presentation-only: the owning page keeps the source list in memory and
 * slices it with `paginateAlerts`. This keeps the DOM small when the dataset
 * grows to ~1,000 alerts without changing the visual language of the tables.
 */
export default function TablePagination({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
  label = 'records',
  className,
}) {
  if (total === 0) return null

  const first = (page - 1) * pageSize + 1
  const last = Math.min(page * pageSize, total)
  const atStart = page <= 1
  const atEnd = page >= totalPages

  return (
    <div
      className={cn(
        'flex flex-col gap-2 border-t border-white/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <p className="text-[11px] text-slate-500">
        Showing <span className="text-slate-300">{first}</span>–
        <span className="text-slate-300">{last}</span> of{' '}
        <span className="text-slate-300">{total}</span> {label}
      </p>

      <div className="flex items-center gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-slate-500">
          Page {page} / {totalPages}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(page - 1)}
            disabled={atStart}
            aria-label="Previous page"
            className={cn(
              'inline-flex size-7 items-center justify-center rounded-md border transition-colors duration-150',
              atStart
                ? 'cursor-not-allowed border-white/[0.04] text-slate-700'
                : 'border-white/[0.08] text-slate-400 hover:border-white/[0.16] hover:bg-white/[0.05] hover:text-slate-100',
            )}
          >
            <ChevronLeft className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onPageChange(page + 1)}
            disabled={atEnd}
            aria-label="Next page"
            className={cn(
              'inline-flex size-7 items-center justify-center rounded-md border transition-colors duration-150',
              atEnd
                ? 'cursor-not-allowed border-white/[0.04] text-slate-700'
                : 'border-white/[0.08] text-slate-400 hover:border-white/[0.16] hover:bg-white/[0.05] hover:text-slate-100',
            )}
          >
            <ChevronRight className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  )
}
