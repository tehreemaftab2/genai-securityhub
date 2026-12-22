import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from './Sidebar.jsx'
import Topbar from './Topbar.jsx'
import { getNavItem } from '../../data/navigation.js'
import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import { APP } from '../../utils/constants.js'

/**
 * Application shell: persistent sidebar, sticky top bar, routed content and
 * a slim status footer. Handles the mobile navigation drawer lifecycle.
 */
export default function MainLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const location = useLocation()
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const currentPage = getNavItem(location.pathname)

  useEffect(() => {
    setSidebarOpen(false)
  }, [location.pathname])

  useEffect(() => {
    if (isDesktop) setSidebarOpen(false)
  }, [isDesktop])

  useEffect(() => {
    document.title = currentPage
      ? `${currentPage.name} · ${APP.name}`
      : `${APP.name} — Security Intelligence`
  }, [currentPage])

  useEffect(() => {
    if (!sidebarOpen) return undefined

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') setSidebarOpen(false)
    }

    document.body.style.overflow = 'hidden'
    document.addEventListener('keydown', handleKeyDown)

    return () => {
      document.body.style.overflow = ''
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [sidebarOpen])

  return (
    <div className="relative min-h-screen bg-ink-950 text-slate-200">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-sky-400 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-slate-950"
      >
        Skip to content
      </a>

      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0">
        <div className="app-backdrop absolute inset-0" />
        <div className="grid-overlay absolute inset-x-0 top-0 h-[560px]" />
      </div>

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="relative z-10 flex min-h-screen flex-col lg:pl-[264px]">
        <Topbar onMenuClick={() => setSidebarOpen(true)} />

        <main
          id="main-content"
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 sm:py-8 lg:px-8 lg:py-9"
        >
          <Outlet />
        </main>

        <footer className="mx-auto flex w-full max-w-[1440px] flex-col gap-1.5 border-t border-white/[0.06] px-4 py-5 text-[11px] text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p className="text-slate-500">
            {APP.name} · Intelligent security alert correlation &amp; threat
            investigation
          </p>
          <p className="font-mono tracking-wide">
            Frontend foundation · v{APP.version}
          </p>
        </footer>
      </div>
    </div>
  )
}
