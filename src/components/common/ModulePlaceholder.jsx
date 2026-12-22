import Badge from './Badge.jsx'
import Card from './Card.jsx'
import PageHeader from './PageHeader.jsx'

/**
 * Shared, deliberately lightweight scaffold used by modules that will be
 * implemented in later phases. Keeps placeholder pages consistent without
 * implying live functionality.
 */
export default function ModulePlaceholder({
  eyebrow,
  title,
  description,
  icon: Icon,
  phase = 'Scaffolded',
  note,
  capabilities = [],
}) {
  return (
    <div className="space-y-7">
      <PageHeader
        eyebrow={eyebrow}
        title={title}
        description={description}
        actions={<Badge variant="info" dot>{phase}</Badge>}
      />

      <Card className="relative overflow-hidden p-6 sm:p-8">
        <Icon
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 size-44 text-sky-400/[0.04]"
          strokeWidth={1}
        />

        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-400/[0.08] text-sky-300">
            <Icon className="size-6" strokeWidth={1.7} />
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-semibold tracking-tight text-white">
                Module foundation ready
              </h2>
              <Badge variant="neutral">Part 1</Badge>
            </div>

            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
              {note ??
                'This route and its layout are in place. Functional data, controls and workflows arrive in a future phase.'}
            </p>
          </div>
        </div>
      </Card>

      {capabilities.length > 0 ? (
        <section aria-labelledby="planned-capabilities">
          <h2
            id="planned-capabilities"
            className="mb-3 font-mono text-[10px] uppercase tracking-[0.2em] text-slate-500"
          >
            Planned capabilities
          </h2>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((capability, index) => (
              <Card
                key={capability.title}
                className="p-5 transition-colors duration-150 hover:border-white/[0.12]"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-[10px] tracking-widest text-slate-600">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <span className="size-1.5 rounded-full bg-sky-400/40" />
                </div>

                <h3 className="mt-4 text-sm font-semibold text-slate-100">
                  {capability.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                  {capability.description}
                </p>
              </Card>
            ))}
          </div>
        </section>
      ) : null}
    </div>
  )
}
