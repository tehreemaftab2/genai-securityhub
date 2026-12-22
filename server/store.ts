import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateId, hashPassword } from './crypto.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const SEED_PATH = path.join(__dirname, 'data', 'seed.json')
const STATE_PATH = path.join(__dirname, 'data', 'runtime_state.json')

export interface EntityRecord {
  id: number
  entity_id: string
  entity_type: 'attacker' | 'victim'
  description: string
  created_at: string
}

export interface AlertRecord {
  id: number
  alert_id: string
  attacker_id: string
  victim_id: string
  channel: string
  timestamp: string
  title: string
  summary: string
  risk_level: 'Critical' | 'High' | 'Medium' | 'Low'
  status: string
  source: string
  confidence: number
  created_at: string
  updated_at: string
}

export interface ConnectionRecord {
  id: number
  source_entity_id: string
  target_entity_id: string
  relationship_type: string
  description: string
  confidence_score: number
  alert_id: string
  created_at: string
}

export interface ActionLogRecord {
  id: number
  alert_id: string
  recommended_action: string
  action_taken: string
  approval_status: string
  execution_result: string
  created_at: string
}

export interface UserRecord {
  id: string
  email: string
  name: string
  role: 'admin' | 'analyst' | 'viewer'
  password_hash: string
  created_at: string
}

export interface AuditLogRecord {
  id: string
  timestamp: string
  actor: string
  role: string
  action: string
  resource: string
  detail: string
}

export interface ScanObservation {
  id: string
  owner_id: string
  platform: 'Email' | 'Gmail' | 'Outlook' | 'WhatsApp' | 'Instagram' | 'Facebook' | 'Scanner' | 'Endpoint'
  source_type: 'manual_text' | 'url' | 'domain' | 'ip' | 'hash' | 'eml_file' | 'screenshot_ocr' | 'profile_link' | 'api_sync'
  title: string
  content_preview: string
  sender?: string
  target?: string
  filename?: string
  ocr_text?: string
  email_auth?: {
    from?: string
    reply_to?: string
    return_path?: string
    subject?: string
    spf?: string
    dkim?: string
    dmarc?: string
    spoofing_detected?: boolean
    spoofing_reasons?: string[]
    attachments?: Array<{ filename: string; content_type: string; size: number; risky: boolean; sha256?: string }>
  }
  indicators: Array<{
    type: string
    value: string
    normalized: string
    label: string
    suspicious: boolean
    reason?: string
  }>
  signals: Array<{
    category: string
    label: string
    severity: 'Critical' | 'High' | 'Medium' | 'Low'
    weight: number
    evidence: string
  }>
  classification: string
  verdict: 'Confirmed Malicious' | 'Suspicious' | 'Unverified' | 'Low Risk'
  risk_score: number
  risk_level: 'Critical' | 'High' | 'Medium' | 'Low'
  confidence: number
  explanation: string
  recommendations: string[]
  ai_mode: 'gemini' | 'deterministic_fallback'
  unified_threat_id?: string | null
  linked_alert_id?: string | null
  vt_summary?: {
    queried: boolean
    malicious: number
    suspicious: number
    harmless: number
    detail?: string
  }
  created_at: string
}

export interface UnifiedThreat {
  id: string
  title: string
  summary: string
  combined_risk: 'Critical' | 'High' | 'Medium' | 'Low'
  risk_score: number
  confidence: number
  status: 'Active' | 'Investigating' | 'Contained' | 'Resolved'
  platforms: string[]
  observation_ids: string[]
  shared_indicators: Array<{
    type: string
    value: string
    normalized: string
    occurrences: number
    platforms: string[]
  }>
  evidence_reasons: string[]
  ai_explanation: string
  timeline: Array<{
    observation_id: string
    platform: string
    source_type: string
    title: string
    timestamp: string
    risk_level: string
    risk_score: number
    sender?: string
  }>
  first_seen: string
  last_seen: string
  created_at: string
  updated_at: string
}

export interface IntegrationState {
  id: 'gmail' | 'outlook' | 'meta' | 'virustotal' | 'wazuh'
  name: string
  connected: boolean
  configured: boolean
  status: 'connected' | 'awaiting_credentials' | 'awaiting_consent' | 'error' | 'disconnected'
  account_label?: string | null
  permissions?: string[]
  encrypted_token?: string | null
  last_sync_at?: string | null
  last_error?: string | null
  items_synced: number
  owner_id?: string | null
}

export interface DeviceEvent {
  id: string
  agent_id: string
  agent_name: string
  rule_id: string
  rule_level: number
  category: string
  title: string
  description: string
  src_ip?: string
  timestamp: string
  severity: 'Critical' | 'High' | 'Medium' | 'Low'
}

export interface WorkspaceSettings {
  retention_days: number
  correlation_min_confidence: number
  notify_critical: boolean
  notify_cross_platform: boolean
  default_landing_view: string
  display_density: 'comfortable' | 'compact'
  timezone: string
}

export interface DataStore {
  entities: EntityRecord[]
  alerts: AlertRecord[]
  connections: ConnectionRecord[]
  action_logs: ActionLogRecord[]
  ai_analysis: any
  users: UserRecord[]
  audit_logs: AuditLogRecord[]
  scans: ScanObservation[]
  unified_threats: UnifiedThreat[]
  integrations: IntegrationState[]
  device_events: DeviceEvent[]
  settings: WorkspaceSettings
}

const DEFAULT_INTEGRATIONS: IntegrationState[] = [
  {
    id: 'gmail',
    name: 'Gmail API (Google OAuth 2.0)',
    connected: false,
    configured: false,
    status: 'awaiting_credentials',
    permissions: ['https://www.googleapis.com/auth/gmail.readonly'],
    items_synced: 0,
  },
  {
    id: 'outlook',
    name: 'Microsoft Graph (Outlook)',
    connected: false,
    configured: false,
    status: 'awaiting_credentials',
    permissions: ['Mail.Read', 'offline_access', 'User.Read'],
    items_synced: 0,
  },
  {
    id: 'meta',
    name: 'Meta Graph API (Instagram, Facebook & WhatsApp Business)',
    connected: false,
    configured: false,
    status: 'awaiting_credentials',
    permissions: [
      'pages_show_list',
      'pages_read_engagement',
      'instagram_basic',
      'instagram_manage_insights',
    ],
    items_synced: 0,
  },
  {
    id: 'virustotal',
    name: 'VirusTotal API v3',
    connected: false,
    configured: false,
    status: 'awaiting_credentials',
    permissions: ['url_lookup', 'domain_lookup', 'ip_lookup', 'file_hash_lookup'],
    items_synced: 0,
  },
  {
    id: 'wazuh',
    name: 'Wazuh Endpoint Security Manager',
    connected: false,
    configured: false,
    status: 'awaiting_credentials',
    permissions: ['agents:read', 'alerts:read'],
    items_synced: 0,
  },
]

const DEFAULT_SETTINGS: WorkspaceSettings = {
  retention_days: Number(process.env.RETENTION_DAYS || 90),
  correlation_min_confidence: 65,
  notify_critical: true,
  notify_cross_platform: true,
  default_landing_view: '/',
  display_density: 'comfortable',
  timezone: 'UTC',
}

let cachedStore: DataStore | null = null

function refreshIntegrationEnvFlags(store: DataStore): void {
  const byId = new Map(store.integrations.map((i) => [i.id, i]))
  const setFlag = (id: IntegrationState['id'], hasCreds: boolean, isDirectApi = false) => {
    const rec = byId.get(id)
    if (!rec) return
    rec.configured = hasCreds
    if (!hasCreds) {
      rec.connected = false
      rec.status = 'awaiting_credentials'
    } else if (isDirectApi) {
      if (rec.status === 'awaiting_credentials') {
        rec.status = 'disconnected'
      }
    } else if (!rec.connected && rec.status === 'awaiting_credentials') {
      rec.status = 'awaiting_consent'
    }
  }

  setFlag('gmail', Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET))
  setFlag('outlook', Boolean(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET))
  setFlag(
    'meta',
    Boolean(
      (process.env.META_APP_ID && process.env.META_APP_SECRET) ||
        (process.env.WHATSAPP_CLOUD_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    ),
  )
  setFlag('virustotal', Boolean(process.env.VIRUSTOTAL_API_KEY), true)
  setFlag(
    'wazuh',
    Boolean(process.env.WAZUH_API_URL && process.env.WAZUH_API_USER && process.env.WAZUH_API_PASSWORD),
    true,
  )
}

export async function initStore(): Promise<DataStore> {
  if (cachedStore) {
    refreshIntegrationEnvFlags(cachedStore)
    return cachedStore
  }

  const rawSeed = fs.readFileSync(SEED_PATH, 'utf8')
  const seed = JSON.parse(rawSeed)

  let runtime: Partial<DataStore> = {}
  if (fs.existsSync(STATE_PATH)) {
    try {
      runtime = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'))
    } catch {
      runtime = {}
    }
  }

  const defaultUsers: UserRecord[] =
    runtime.users && runtime.users.length > 0
      ? runtime.users
      : [
          {
            id: 'USR-ADMIN',
            email: 'analyst@sentinel.local',
            name: 'Alex Rivera',
            role: 'admin',
            password_hash: await hashPassword('Sentinel@2026'),
            created_at: new Date().toISOString(),
          },
        ]

  cachedStore = {
    entities: seed.entities || [],
    alerts: runtime.alerts || seed.alerts || [],
    connections: runtime.connections || seed.connections || [],
    action_logs: runtime.action_logs || seed.action_logs || [],
    ai_analysis: runtime.ai_analysis || seed.ai_analysis || null,
    users: defaultUsers,
    audit_logs: runtime.audit_logs || [
      {
        id: 'AUD-INIT',
        timestamp: new Date().toISOString(),
        actor: 'system',
        role: 'admin',
        action: 'bootstrap',
        resource: 'database',
        detail: `Loaded ${seed.alerts?.length || 0} alerts, ${seed.entities?.length || 0} entities, and ${seed.connections?.length || 0} connections from Sentinel AI SQLite snapshot.`,
      },
    ],
    scans: runtime.scans || [],
    unified_threats: runtime.unified_threats || [],
    integrations:
      runtime.integrations && runtime.integrations.length > 0
        ? runtime.integrations
        : DEFAULT_INTEGRATIONS.map((i) => ({ ...i })),
    device_events: runtime.device_events || [],
    settings: runtime.settings ? { ...DEFAULT_SETTINGS, ...runtime.settings } : { ...DEFAULT_SETTINGS },
  }

  refreshIntegrationEnvFlags(cachedStore)
  return cachedStore
}

export function getStore(): DataStore {
  if (!cachedStore) {
    throw new Error('DataStore not initialized. Call initStore() first.')
  }
  refreshIntegrationEnvFlags(cachedStore)
  return cachedStore
}

export function persistStore(): void {
  if (!cachedStore) return
  try {
    const payload = {
      alerts: cachedStore.alerts,
      connections: cachedStore.connections,
      action_logs: cachedStore.action_logs,
      ai_analysis: cachedStore.ai_analysis,
      users: cachedStore.users,
      audit_logs: cachedStore.audit_logs.slice(0, 500),
      scans: cachedStore.scans.slice(0, 1000),
      unified_threats: cachedStore.unified_threats,
      integrations: cachedStore.integrations,
      device_events: cachedStore.device_events.slice(0, 500),
      settings: cachedStore.settings,
    }
    fs.writeFileSync(STATE_PATH, JSON.stringify(payload))
  } catch (err) {
    console.warn('[Sentinel AI] Could not persist runtime state:', err)
  }
}

export function addAuditLog(actor: string, role: string, action: string, resource: string, detail: string): void {
  const store = getStore()
  store.audit_logs.unshift({
    id: generateId('AUD'),
    timestamp: new Date().toISOString(),
    actor,
    role,
    action,
    resource,
    detail,
  })
  if (store.audit_logs.length > 500) {
    store.audit_logs.length = 500
  }
  persistStore()
}
