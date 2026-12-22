import { Inbox, LoaderCircle, RefreshCw, TriangleAlert } from 'lucide-react'
import Button from './Button.jsx'
import { cn } from '../../utils/cn.js'

/**
 * Shared loading / error / empty surfaces used by backend-backed pages.
 * They intentionally never substitute fabricated records when a request fails.
 */

export function LoadingState({ label = 'Loading data…', className }) {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col items-center justify-center gap-3 px-6 py-14 text-center',
        className,
      )}
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-5 animate-spin text-sky-400"
      />
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  )
}

export function ErrorState({
  title = 'Unable to load data',
  error,
  onRetry,
  className,
}) {
  const message =
    typeof error === 'string'
      ? error
      : error?.message || 'An unexpected error occurred.'

  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center',
        className,
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-full border border-red-400/20 bg-red-500/10 text-red-300">
        <TriangleAlert className="size-4" />
      </span>
      <p className="mt-3 text-sm font-medium text-slate-200">{title}</p>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
        {message}
      </p>
      {onRetry ? (
        <Button
          variant="secondary"
          size="sm"
          onClick={onRetry}
          icon={RefreshCw}
          className="mt-4"
        >
          Retry
        </Button>
      ) : null}
    </div>
  )
}

export function EmptyState({
  icon: Icon = Inbox,
  title = 'No records found',
  description,
  action,
  className,
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center px-6 py-12 text-center',
        className,
      )}
    >
      <span className="flex size-10 items-center justify-center rounded-full border border-white/[0.07] bg-white/[0.03] text-slate-500">
        <Icon className="size-4" />
      </span>
      <p className="mt-3 text-sm font-medium text-slate-300">{title}</p>
      {description ? (
        <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}
