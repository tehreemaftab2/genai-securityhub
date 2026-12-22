import { Link } from 'react-router-dom'
import { cn } from '../../utils/cn.js'

const VARIANTS = {
  primary:
    'bg-sky-400 text-slate-950 hover:bg-sky-300 shadow-[0_1px_0_1px_rgba(255,255,255,0.18)_inset,0_10px_30px_-18px_rgba(56,189,248,0.9)]',
  secondary:
    'border border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/20 hover:bg-white/[0.06]',
  ghost: 'text-slate-400 hover:bg-white/[0.05] hover:text-slate-100',
  danger: 'bg-red-500 text-white hover:bg-red-400',
}

const SIZES = {
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-xs',
  md: 'h-9 gap-2 rounded-lg px-4 text-sm',
}

/**
 * Shared button primitive. Renders a router link when `to` is provided,
 * otherwise a native button.
 */
export default function Button({
  variant = 'primary',
  size = 'md',
  icon: Icon,
  iconRight: IconRight,
  to,
  className,
  children,
  ...props
}) {
  const classes = cn(
    'inline-flex select-none items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950',
    VARIANTS[variant] ?? VARIANTS.primary,
    SIZES[size] ?? SIZES.md,
    className,
  )

  const content = (
    <>
      {Icon ? <Icon className="size-4 shrink-0" strokeWidth={2} /> : null}
      <span>{children}</span>
      {IconRight ? (
        <IconRight className="size-4 shrink-0" strokeWidth={2} />
      ) : null}
    </>
  )

  if (to) {
    return (
      <Link to={to} className={classes} {...props}>
        {content}
      </Link>
    )
  }

  return (
    <button type="button" className={classes} {...props}>
      {content}
    </button>
  )
}
