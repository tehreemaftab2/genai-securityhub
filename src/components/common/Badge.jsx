import { cn } from '../../utils/cn.js'

const VARIANTS = {
  neutral: 'border-white/10 bg-white/[0.04] text-slate-300',
  info: 'border-sky-400/20 bg-sky-400/10 text-sky-300',
  brand: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300',
  success: 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300',
  warning: 'border-amber-400/20 bg-amber-400/10 text-amber-300',
  orange: 'border-orange-400/20 bg-orange-400/10 text-orange-300',
  critical: 'border-red-400/20 bg-red-400/10 text-red-300',
}

const DOTS = {
  neutral: 'bg-slate-400',
  info: 'bg-sky-400',
  brand: 'bg-cyan-400',
  success: 'bg-emerald-400',
  warning: 'bg-amber-400',
  orange: 'bg-orange-400',
  critical: 'bg-red-400',
}

/**
 * Compact status / severity indicator.
 */
export default function Badge({
  variant = 'neutral',
  dot = false,
  className,
  children,
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium',
        VARIANTS[variant] ?? VARIANTS.neutral,
        className,
      )}
    >
      {dot ? (
        <span
          aria-hidden="true"
          className={cn(
            'size-1.5 rounded-full',
            DOTS[variant] ?? DOTS.neutral,
            variant === 'critical' && 'animate-pulse',
          )}
        />
      ) : null}
      {children}
    </span>
  )
}
