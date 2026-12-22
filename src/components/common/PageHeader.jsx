/**
 * Consistent page heading with optional eyebrow, badge and actions.
 */
export default function PageHeader({
  eyebrow,
  title,
  description,
  badge,
  actions,
}) {
  return (
    <header className="flex flex-col gap-4 pb-7 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-2 font-mono text-[11px] uppercase tracking-[0.2em] text-sky-400/80">
            {eyebrow}
          </p>
        ) : null}

        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-[28px]">
            {title}
          </h1>
          {badge}
        </div>

        {description ? (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
            {description}
          </p>
        ) : null}
      </div>

      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>
      ) : null}
    </header>
  )
}
