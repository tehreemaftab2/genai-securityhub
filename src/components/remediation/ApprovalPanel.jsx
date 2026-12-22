import { ShieldCheck, TriangleAlert, X } from 'lucide-react'

/**
 * Explicit analyst approval surface for high / critical simulations. The two
 * YES / NO buttons make the approval decision unambiguous and auditable.
 */
export default function ApprovalPanel({
  prompt,
  approveLabel = 'YES · Simulate action',
  declineLabel = 'NO · Decline',
  onApprove,
  onDecline,
  disabled = false,
  note = 'No real IP address, network, account or device will be modified.',
}) {
  return (
    <div className="rounded-xl border border-red-400/25 bg-red-500/[0.06] p-4">
      <div className="flex items-start gap-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-red-400/30 bg-red-500/10 text-red-300">
          <TriangleAlert className="size-4" strokeWidth={1.9} />
        </span>
        <div className="min-w-0">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-red-300">
            Explicit analyst approval required
          </p>
          <p className="mt-1 text-xs font-medium leading-relaxed text-slate-200">
            {prompt}
          </p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onApprove}
          disabled={disabled}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg bg-red-500 px-4 text-sm font-semibold text-white transition-colors duration-150 hover:bg-red-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ShieldCheck className="size-4" strokeWidth={2} />
          {approveLabel}
        </button>

        <button
          type="button"
          onClick={onDecline}
          disabled={disabled}
          className="inline-flex h-9 items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-4 text-sm font-medium text-slate-200 transition-colors duration-150 hover:border-white/20 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <X className="size-4" strokeWidth={2} />
          {declineLabel}
        </button>
      </div>

      <p className="mt-2.5 text-[10px] leading-relaxed text-slate-500">{note}</p>
    </div>
  )
}
