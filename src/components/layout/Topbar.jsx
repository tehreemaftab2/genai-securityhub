import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import {
  Bell,
  BellOff,
  ChevronDown,
  Menu,
  Search,
  Settings2,
} from 'lucide-react'
import Badge from '../common/Badge.jsx'
import { getNavItem } from '../../data/navigation.js'
import { useClickOutside } from '../../hooks/useClickOutside.js'
import { APP } from '../../utils/constants.js'

/**
 * Sticky application header with contextual page title, global search,
 * notifications and the signed-in analyst profile.
 */
export default function Topbar({ onMenuClick }) {
  const { pathname } = useLocation()
  const current = getNavItem(pathname)

  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [query, setQuery] = useState('')

  const notificationRef = useRef(null)
  const searchRef = useRef(null)

  useClickOutside(
    notificationRef,
    () => setNotificationsOpen(false),
    notificationsOpen,
  )

  useEffect(() => {
    setNotificationsOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!notificationsOpen) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setNotificationsOpen(false)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [notificationsOpen])

  // Press "/" to jump into global search, like most SOC tooling.
  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) {
        return
      }

      const target = event.target
      const isEditable =
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)

      if (isEditable) return

      event.preventDefault()
      searchRef.current?.focus()
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <header className="sticky top-0 z-30 border-b border-white/[0.06] bg-ink-950/80 backdrop-blur-xl">
      <div className="flex h-16 items-center gap-3 px-4 sm:gap-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onMenuClick}
          aria-label="Open navigation"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-slate-400 transition-colors hover:bg-white/[0.06] hover:text-slate-100 lg:hidden"
        >
          <Menu className="size-4" />
        </button>

        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 truncate font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
            <span className="hidden sm:inline">Sentinel</span>
            <span aria-hidden="true" className="hidden text-slate-700 sm:inline">
              /
            </span>
            <span className="truncate text-sky-400/80">
              {current?.label ?? 'Workspace'}
            </span>
          </p>
          <p className="truncate text-sm font-semibold tracking-tight text-white">
            {current?.name ?? 'Sentinel AI'}
          </p>
        </div>

        <form
          role="search"
          onSubmit={(event) => event.preventDefault()}
          className="relative ml-auto hidden w-full max-w-[240px] md:block lg:max-w-sm"
        >
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-500"
          />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search alerts, hosts, IOCs…"
            aria-label="Search the Sentinel workspace"
            className="h-9 w-full rounded-lg border border-white/[0.07] bg-white/[0.03] pl-9 pr-12 text-sm text-slate-200 placeholder:text-slate-500 transition-colors duration-150 hover:border-white/[0.12] focus:border-sky-400/40 focus:bg-white/[0.05] focus:outline-none focus:ring-2 focus:ring-sky-400/10 [&::-webkit-search-cancel-button]:hidden"
          />
          <kbd
            aria-hidden="true"
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-slate-500"
          >
            /
          </kbd>
        </form>

        <div ref={notificationRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setNotificationsOpen((isOpen) => !isOpen)}
            aria-label="Notifications"
            aria-haspopup="dialog"
            aria-expanded={notificationsOpen}
            className="relative flex size-9 items-center justify-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-slate-400 transition-colors duration-150 hover:bg-white/[0.06] hover:text-slate-100"
          >
            <Bell className="size-4" />
            <span
              aria-hidden="true"
              className="absolute right-2 top-2 size-1.5 rounded-full bg-red-400 ring-2 ring-ink-950"
            />
          </button>

          {notificationsOpen ? (
            <div
              role="dialog"
              aria-label="Notifications"
              className="absolute right-0 top-11 w-[300px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-xl border border-white/[0.08] bg-ink-850 shadow-2xl shadow-black/50"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-300">
                  Notifications
                </p>
                <Badge variant="critical" dot>
                  Live
                </Badge>
              </div>

              <div className="flex flex-col items-center px-5 py-8 text-center">
                <span className="flex size-10 items-center justify-center rounded-full border border-white/[0.06] bg-white/[0.03] text-slate-500">
                  <BellOff className="size-4" />
                </span>
                <p className="mt-3 text-sm font-medium text-slate-300">
                  No notifications
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">
                  Critical alert notifications will surface here once ingestion
                  is connected.
                </p>
              </div>

              <Link
                to="/settings"
                onClick={() => setNotificationsOpen(false)}
                className="flex items-center justify-between gap-2 border-t border-white/[0.06] px-4 py-2.5 text-xs text-slate-400 transition-colors hover:bg-white/[0.03] hover:text-slate-200"
              >
                <span>Notification settings</span>
                <Settings2 className="size-3.5" />
              </Link>
            </div>
          ) : null}
        </div>

        <div
          aria-hidden="true"
          className="hidden h-6 w-px shrink-0 bg-white/[0.07] sm:block"
        />

        <Link
          to="/settings"
          aria-label={`${APP.user.name}, ${APP.user.role}. Open settings.`}
          className="flex shrink-0 items-center gap-2.5 rounded-lg border border-transparent p-1 pr-2 transition-colors duration-150 hover:border-white/[0.06] hover:bg-white/[0.03]"
        >
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full border border-sky-400/20 bg-sky-400/10 text-[11px] font-semibold text-sky-200">
            {APP.user.initials}
          </span>

          <span className="hidden leading-tight sm:block">
            <span className="block text-xs font-medium text-slate-200">
              {APP.user.name}
            </span>
            <span className="block text-[10px] text-slate-500">
              {APP.user.role}
            </span>
          </span>

          <ChevronDown
            aria-hidden="true"
            className="hidden size-3.5 text-slate-500 sm:block"
          />
        </Link>
      </div>
    </header>
  )
}
