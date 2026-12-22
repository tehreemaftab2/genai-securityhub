import { cn } from '../../utils/cn.js'

/**
 * Base surface for dashboard content.
 */
export default function Card({ className, children, ...props }) {
  return (
    <div
      className={cn(
        'rounded-xl border border-white/[0.06] bg-ink-900/70 shadow-[0_24px_48px_-32px_rgba(2,6,23,0.9)]',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  )
}
