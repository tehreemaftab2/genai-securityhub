import { NavLink, Link } from 'react-router-dom'
import { Activity, ShieldCheck, X } from 'lucide-react'
import { navSections } from '../../data/navigation.js'
import { APP } from '../../utils/constants.js'
import { cn } from '../../utils/cn.js'

/**
 * Primary navigation. Fixed on large screens, off-canvas drawer on mobile.
 */
export default function Sidebar({ open, onClose }) {
  return (
    <>
      <div
        aria-hidden="true"
        onClick={onClose}
        className={cn(
          'fixed inset-0 z-40 bg-ink-950/70 backdrop-blur-sm transition-opacity duration-200 lg:hidden',
          open ? 'opacity-100' : 'pointer-events-none opacity-0',
        )}
      />

      <aside
        aria-label="Primary navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-[264px] flex-col border-r border-white/[0.06] bg-ink-900/95 backdrop-blur-xl transition-transform duration-200 ease-out lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 shrink-0 items-center gap-3 border-b border-white/[0.06] px-5">
          <Link
            to="/"
            onClick={onClose}
            className="flex min-w-0 items-center gap-3 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400/70"
          >
            <span className="relative flex size-9 shrink-0 items-center justify-center rounded-lg border border-sky-400/25 bg-sky-400/10 text-sky-300 shadow-[0_0_24px_-8px_rgba(56,189,248,0.6)]">
              <ShieldCheck className="size-[18px]" strokeWidth={2} />
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -top-0.5 size-1.5 rounded-full bg-cyan-300 shadow-[0_0_6px_2px_rgba(34,211,238,0.45)]"
              />
            </span>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[15px] font-semibold tracking-tight text-white">
                Sentinel <span className="text-sky-400">AI</span>
              </span>
              <span className="block truncate font-mono text-[9px] uppercase tracking-[0.18em] text-slate-500">
                Cyber defense platform
              </span>
            </span>
          </Link>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close navigation"
            className="ml-auto flex size-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-white/[0.05] hover:text-slate-200 lg:hidden"
          >
            <X className="size-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {navSections.map((section) => (
            <div key={section.title}>
              <p className="px-3 pb-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-slate-600">
                {section.title}
              </p>
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={Boolean(item.end)}
                        onClick={onClose}
                        className={({ isActive }) =>
                          cn(
                            'group relative flex items-center gap-3 rounded-lg px-3 py-1.5 text-[13px] transition-colors duration-150',
                            isActive
                              ? 'bg-sky-400/[0.08] text-white'
                              : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-200',
                          )
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <span
                              aria-hidden="true"
                              className={cn(
                                'absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-sky-400 transition-opacity duration-150',
                                isActive ? 'opacity-100' : 'opacity-0',
                              )}
                            />
                            <Icon
                              className={cn(
                                'size-[16px] shrink-0 transition-colors duration-150',
                                isActive
                                  ? 'text-sky-400'
                                  : 'text-slate-500 group-hover:text-slate-300',
                              )}
                              strokeWidth={1.8}
                            />
                            <span className="truncate font-medium">{item.name}</span>
                          </>
                        )}
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="shrink-0 border-t border-white/[0.06] p-3">
          <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3">
            <div className="flex items-center gap-2">
              <Activity className="size-3.5 text-emerald-400" strokeWidth={2} />
              <span className="text-xs font-medium text-slate-300">
                Platform status
              </span>
              <span className="ml-auto inline-flex items-center gap-1.5 text-[10px] font-medium text-emerald-300">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_1px_rgba(52,211,153,0.6)]"
                />
                Operational
              </span>
            </div>
            <p className="mt-1.5 font-mono text-[10px] text-slate-600">
              Sentinel Core · v{APP.version}
            </p>
          </div>
        </div>
      </aside>
    </>
  )
}
