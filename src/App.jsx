import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import MainLayout from './components/layout/MainLayout.jsx'
import { LoadingState } from './components/common/AsyncState.jsx'
import { ActionProvider } from './context/ActionContext.jsx'

const AiAssistant = lazy(() => import('./pages/AiAssistant.jsx'))
const AlertDetails = lazy(() => import('./pages/AlertDetails.jsx'))
const Alerts = lazy(() => import('./pages/Alerts.jsx'))
const ConnectedAccounts = lazy(() => import('./pages/ConnectedAccounts.jsx'))
const Connections = lazy(() => import('./pages/Connections.jsx'))
const Correlation = lazy(() => import('./pages/Correlation.jsx'))
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'))
const DeviceSecurity = lazy(() => import('./pages/DeviceSecurity.jsx'))
const EmailSecurity = lazy(() => import('./pages/EmailSecurity.jsx'))
const EntityDetails = lazy(() => import('./pages/EntityDetails.jsx'))
const FacebookSecurity = lazy(() => import('./pages/FacebookSecurity.jsx'))
const InstagramSecurity = lazy(() => import('./pages/InstagramSecurity.jsx'))
const Investigations = lazy(() => import('./pages/Investigations.jsx'))
const NotFound = lazy(() => import('./pages/NotFound.jsx'))
const Remediation = lazy(() => import('./pages/Remediation.jsx'))
const Reports = lazy(() => import('./pages/Reports.jsx'))
const SettingsPage = lazy(() => import('./pages/Settings.jsx'))
const ThreatGraph = lazy(() => import('./pages/ThreatGraph.jsx'))
const ThreatIntelligence = lazy(() => import('./pages/ThreatIntelligence.jsx'))
const UnifiedScanner = lazy(() => import('./pages/UnifiedScanner.jsx'))
const WhatsAppSecurity = lazy(() => import('./pages/WhatsAppSecurity.jsx'))

function RouteLoader({ children }) {
  return (
    <Suspense
      fallback={
        <LoadingState
          label="Loading workspace…"
          className="min-h-[60vh] justify-center"
        />
      }
    >
      {children}
    </Suspense>
  )
}

function route(element) {
  return <RouteLoader>{element}</RouteLoader>
}

export default function App() {
  return (
    <ActionProvider>
      <Routes>
        <Route element={<MainLayout />}>
          <Route index element={route(<Dashboard />)} />
          <Route path="email-security" element={route(<EmailSecurity />)} />
          <Route path="whatsapp-security" element={route(<WhatsAppSecurity />)} />
          <Route path="instagram-security" element={route(<InstagramSecurity />)} />
          <Route path="facebook-security" element={route(<FacebookSecurity />)} />
          <Route path="scanner" element={route(<UnifiedScanner />)} />
          <Route path="connected-accounts" element={route(<ConnectedAccounts />)} />
          <Route path="threat-intelligence" element={route(<ThreatIntelligence />)} />
          <Route path="device-security" element={route(<DeviceSecurity />)} />
          <Route path="ai-assistant" element={route(<AiAssistant />)} />
          <Route path="alerts" element={route(<Alerts />)} />
          <Route path="alerts/:alertId" element={route(<AlertDetails />)} />
          <Route path="entities/:entityId" element={route(<EntityDetails />)} />
          <Route path="connections" element={route(<Connections />)} />
          <Route path="correlation" element={route(<Correlation />)} />
          <Route path="threat-graph" element={route(<ThreatGraph />)} />
          <Route path="investigations" element={route(<Investigations />)} />
          <Route path="remediation" element={route(<Remediation />)} />
          <Route path="reports" element={route(<Reports />)} />
          <Route path="settings" element={route(<SettingsPage />)} />
          <Route path="*" element={route(<NotFound />)} />
        </Route>
      </Routes>
    </ActionProvider>
  )
}
