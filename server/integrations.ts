import crypto from 'node:crypto'
import { decryptSecret, encryptSecret } from './crypto.js'
import { generateId } from './crypto.js'
import { addAuditLog, getStore, persistStore, type DeviceEvent } from './store.js'

const OAUTH_STATES = new Map<string, { integration: string; ownerId: string; createdAt: number }>()

function makeState(integration: string, ownerId: string): string {
  const state = crypto.randomBytes(16).toString('hex')
  OAUTH_STATES.set(state, { integration, ownerId, createdAt: Date.now() })
  return state
}

export function consumeOAuthState(state: string, integration: string): { ownerId: string } | null {
  const entry = OAUTH_STATES.get(state)
  if (!entry || entry.integration !== integration) return null
  OAUTH_STATES.delete(state)
  if (Date.now() - entry.createdAt > 10 * 60 * 1000) return null
  return { ownerId: entry.ownerId }
}

export function getPublicIntegrations() {
  const store = getStore()
  return store.integrations.map((i) => ({
    id: i.id,
    name: i.name,
    connected: i.connected,
    configured: i.configured,
    status: i.status,
    account_label: i.account_label || null,
    permissions: i.permissions || [],
    last_sync_at: i.last_sync_at || null,
    last_error: i.last_error || null,
    items_synced: i.items_synced || 0,
    required_env:
      i.id === 'gmail'
        ? ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REDIRECT_URI']
        : i.id === 'outlook'
          ? ['MICROSOFT_CLIENT_ID', 'MICROSOFT_CLIENT_SECRET', 'MICROSOFT_TENANT_ID']
          : i.id === 'meta'
            ? ['META_APP_ID', 'META_APP_SECRET', 'WHATSAPP_CLOUD_ACCESS_TOKEN', 'WHATSAPP_PHONE_NUMBER_ID']
            : i.id === 'virustotal'
              ? ['VIRUSTOTAL_API_KEY']
              : ['WAZUH_API_URL', 'WAZUH_API_USER', 'WAZUH_API_PASSWORD'],
  }))
}

export function buildOAuthAuthorizeUrl(id: 'gmail' | 'outlook' | 'meta', ownerId: string): { url?: string; error?: string } {
  const state = makeState(id, ownerId)
  if (id === 'gmail') {
    const clientId = process.env.GOOGLE_CLIENT_ID
    const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${process.env.APP_URL || 'http://localhost:3000'}/api/integrations/gmail/callback`
    if (!clientId || !process.env.GOOGLE_CLIENT_SECRET) {
      return { error: 'Gmail API credentials (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET) are not configured in .env.' }
    }
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth')
    url.searchParams.set('client_id', clientId)
    url.searchParams.set('redirect_uri', redirectUri)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', 'https://www.googleapis.com/auth/gmail.readonly')
    url.searchParams.set('access_type', 'offline')
    url.searchParams.set('prompt', 'consent')
    url.searchParams.set('state', state)
    return { url: url.toString() }
  }

  if (id === 'outlook') {
    const clientId = process.env.MICROSOFT_CLIENT_ID
    const tenant = process.env.MICROSOFT_TENANT_ID || 'common'
    const redirectUri = process.env.MICROSOFT_REDIRECT_URI || `${process.env.APP_URL || 'http://localhost:3000'}/api/integrations/outlook/callback`
    if (!clientId || !process.env.MICROSOFT_CLIENT_SECRET) {
      return { error: 'Microsoft Graph credentials (MICROSOFT_CLIENT_ID, MICROSOFT_CLIENT_SECRET) are not configured in .env.' }
    }
    const url = new URL(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/authorize`)
    url.searchParams.set('client_id', clientId)
    url.searchParams.set('redirect_uri', redirectUri)
    url.searchParams.set('response_type', 'code')
    url.searchParams.set('scope', 'Mail.Read offline_access User.Read')
    url.searchParams.set('state', state)
    return { url: url.toString() }
  }

  if (id === 'meta') {
    const appId = process.env.META_APP_ID
    const redirectUri = process.env.META_REDIRECT_URI || `${process.env.APP_URL || 'http://localhost:3000'}/api/integrations/meta/callback`
    if (!appId || !process.env.META_APP_SECRET) {
      return { error: 'Meta Graph credentials (META_APP_ID, META_APP_SECRET) are not configured in .env.' }
    }
    const url = new URL('https://www.facebook.com/v21.0/dialog/oauth')
    url.searchParams.set('client_id', appId)
    url.searchParams.set('redirect_uri', redirectUri)
    url.searchParams.set('scope', 'pages_show_list,pages_read_engagement,instagram_basic')
    url.searchParams.set('state', state)
    return { url: url.toString() }
  }

  return { error: 'Unsupported OAuth provider' }
}

export async function exchangeOAuthCode(
  id: 'gmail' | 'outlook' | 'meta',
  code: string,
  ownerId: string,
): Promise<{ ok: boolean; error?: string }> {
  const store = getStore()
  const rec = store.integrations.find((i) => i.id === id)
  if (!rec) return { ok: false, error: 'Integration record missing' }

  try {
    if (id === 'gmail') {
      const redirectUri = process.env.GOOGLE_REDIRECT_URI || `${process.env.APP_URL || 'http://localhost:3000'}/api/integrations/gmail/callback`
      const resp = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID || '',
          client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      })
      const data: any = await resp.json()
      if (!resp.ok) throw new Error(data.error_description || data.error || 'Gmail token exchange failed')
      rec.encrypted_token = encryptSecret(JSON.stringify(data))
      rec.connected = true
      rec.status = 'connected'
      rec.owner_id = ownerId
      rec.account_label = 'Authorized Google Account'
      rec.last_error = null
      persistStore()
      addAuditLog(ownerId, 'analyst', 'oauth_connect', 'gmail', 'Authorized Gmail API OAuth 2.0 connection.')
      return { ok: true }
    }

    if (id === 'outlook') {
      const tenant = process.env.MICROSOFT_TENANT_ID || 'common'
      const redirectUri = process.env.MICROSOFT_REDIRECT_URI || `${process.env.APP_URL || 'http://localhost:3000'}/api/integrations/outlook/callback`
      const resp = await fetch(`https://login.microsoftonline.com/${encodeURIComponent(tenant)}/oauth2/v2.0/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: process.env.MICROSOFT_CLIENT_ID || '',
          client_secret: process.env.MICROSOFT_CLIENT_SECRET || '',
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }),
      })
      const data: any = await resp.json()
      if (!resp.ok) throw new Error(data.error_description || data.error || 'Outlook token exchange failed')
      rec.encrypted_token = encryptSecret(JSON.stringify(data))
      rec.connected = true
      rec.status = 'connected'
      rec.owner_id = ownerId
      rec.account_label = 'Authorized Microsoft 365 Account'
      rec.last_error = null
      persistStore()
      addAuditLog(ownerId, 'analyst', 'oauth_connect', 'outlook', 'Authorized Microsoft Graph OAuth 2.0 connection.')
      return { ok: true }
    }

    if (id === 'meta') {
      const redirectUri = process.env.META_REDIRECT_URI || `${process.env.APP_URL || 'http://localhost:3000'}/api/integrations/meta/callback`
      const tokenUrl = new URL('https://graph.facebook.com/v21.0/oauth/access_token')
      tokenUrl.searchParams.set('client_id', process.env.META_APP_ID || '')
      tokenUrl.searchParams.set('client_secret', process.env.META_APP_SECRET || '')
      tokenUrl.searchParams.set('redirect_uri', redirectUri)
      tokenUrl.searchParams.set('code', code)
      const resp = await fetch(tokenUrl)
      const data: any = await resp.json()
      if (!resp.ok) throw new Error(data.error?.message || 'Meta token exchange failed')
      rec.encrypted_token = encryptSecret(JSON.stringify(data))
      rec.connected = true
      rec.status = 'connected'
      rec.owner_id = ownerId
      rec.account_label = 'Authorized Meta Professional Account'
      rec.last_error = null
      persistStore()
      addAuditLog(ownerId, 'analyst', 'oauth_connect', 'meta', 'Authorized Meta Graph API connection.')
      return { ok: true }
    }
  } catch (err: any) {
    rec.connected = false
    rec.status = 'error'
    rec.last_error = err?.message || 'OAuth exchange failed'
    persistStore()
    return { ok: false, error: rec.last_error || undefined }
  }
  return { ok: false, error: 'Unsupported provider' }
}

export async function lookupVirusTotal(
  indicatorType: 'url' | 'domain' | 'ip' | 'hash',
  indicatorValue: string,
) {
  const apiKey = process.env.VIRUSTOTAL_API_KEY?.trim()
  const store = getStore()
  const rec = store.integrations.find((i) => i.id === 'virustotal')

  if (!apiKey) {
    return {
      configured: false,
      queried: false,
      status: 'awaiting_credentials',
      message: 'VirusTotal lookup requires VIRUSTOTAL_API_KEY configured in backend .env.',
      indicatorType,
      indicatorValue,
    }
  }

  let endpoint = ''
  if (indicatorType === 'url') {
    const id = Buffer.from(indicatorValue).toString('base64url').replace(/=+$/, '')
    endpoint = `https://www.virustotal.com/api/v3/urls/${id}`
  } else if (indicatorType === 'domain') {
    endpoint = `https://www.virustotal.com/api/v3/domains/${encodeURIComponent(indicatorValue)}`
  } else if (indicatorType === 'ip') {
    endpoint = `https://www.virustotal.com/api/v3/ip_addresses/${encodeURIComponent(indicatorValue)}`
  } else {
    endpoint = `https://www.virustotal.com/api/v3/files/${encodeURIComponent(indicatorValue)}`
  }

  try {
    const resp = await fetch(endpoint, {
      headers: { 'x-apikey': apiKey, Accept: 'application/json' },
    })

    if (resp.status === 429) {
      if (rec) {
        rec.last_error = 'VirusTotal rate limit reached (HTTP 429).'
        persistStore()
      }
      return {
        configured: true,
        queried: false,
        status: 'rate_limited',
        message: 'VirusTotal API rate limit exceeded. Wait briefly before retrying.',
      }
    }
    if (resp.status === 404) {
      if (rec) {
        rec.connected = true
        rec.status = 'connected'
        rec.last_sync_at = new Date().toISOString()
        rec.last_error = null
        persistStore()
      }
      return {
        configured: true,
        queried: true,
        status: 'not_found',
        malicious: 0,
        suspicious: 0,
        harmless: 0,
        undetected: 0,
        message: 'No existing VirusTotal report found for this indicator (unverified).',
      }
    }
    if (!resp.ok) {
      const errBody = await resp.text()
      throw new Error(`HTTP ${resp.status}: ${errBody.slice(0, 180)}`)
    }

    const json: any = await resp.json()
    const stats = json?.data?.attributes?.last_analysis_stats || {}
    if (rec) {
      rec.connected = true
      rec.status = 'connected'
      rec.last_sync_at = new Date().toISOString()
      rec.last_error = null
      rec.items_synced += 1
      persistStore()
    }

    return {
      configured: true,
      queried: true,
      status: 'ok',
      indicatorType,
      indicatorValue,
      malicious: Number(stats.malicious || 0),
      suspicious: Number(stats.suspicious || 0),
      harmless: Number(stats.harmless || 0),
      undetected: Number(stats.undetected || 0),
      reputation: json?.data?.attributes?.reputation ?? null,
      categories: json?.data?.attributes?.categories || null,
      last_analysis_date: json?.data?.attributes?.last_analysis_date || null,
      permalink:
        indicatorType === 'domain'
          ? `https://www.virustotal.com/gui/domain/${indicatorValue}`
          : indicatorType === 'ip'
            ? `https://www.virustotal.com/gui/ip-address/${indicatorValue}`
            : indicatorType === 'hash'
              ? `https://www.virustotal.com/gui/file/${indicatorValue}`
              : null,
    }
  } catch (err: any) {
    if (rec) {
      rec.status = 'error'
      rec.last_error = err?.message || 'VirusTotal lookup failed'
      persistStore()
    }
    return {
      configured: true,
      queried: false,
      status: 'error',
      message: err?.message || 'VirusTotal API request failed.',
    }
  }
}

export async function syncWazuhEvents(): Promise<{
  connected: boolean
  status: string
  message: string
  events: DeviceEvent[]
  agents: any[]
}> {
  const apiUrl = process.env.WAZUH_API_URL?.trim()?.replace(/\/+$/, '')
  const user = process.env.WAZUH_API_USER?.trim()
  const pass = process.env.WAZUH_API_PASSWORD?.trim()
  const store = getStore()
  const rec = store.integrations.find((i) => i.id === 'wazuh')

  if (!apiUrl || !user || !pass) {
    return {
      connected: false,
      status: 'awaiting_credentials',
      message:
        'Wazuh Manager API is not configured. Set WAZUH_API_URL, WAZUH_API_USER, and WAZUH_API_PASSWORD in .env after installing the Wazuh agent.',
      events: store.device_events,
      agents: [],
    }
  }

  try {
    const authHeader = `Basic ${Buffer.from(`${user}:${pass}`).toString('base64')}`
    const tokenResp = await fetch(`${apiUrl}/security/user/authenticate?raw=true`, {
      method: 'POST',
      headers: { Authorization: authHeader },
    })
    if (!tokenResp.ok) throw new Error(`Wazuh authentication failed (HTTP ${tokenResp.status})`)
    const token = await tokenResp.text()

    const agentsResp = await fetch(`${apiUrl}/agents?limit=50`, {
      headers: { Authorization: `Bearer ${token}` },
    })
    const agentsData: any = agentsResp.ok ? await agentsResp.json() : { data: { affected_items: [] } }
    const agents = agentsData?.data?.affected_items || []

    if (rec) {
      rec.connected = true
      rec.status = 'connected'
      rec.last_sync_at = new Date().toISOString()
      rec.last_error = null
      rec.items_synced = agents.length
      rec.account_label = `${agents.length} agent(s) visible`
      persistStore()
    }

    return {
      connected: true,
      status: 'connected',
      message: `Connected to Wazuh Manager (${agents.length} agent(s) registered).`,
      events: store.device_events,
      agents,
    }
  } catch (err: any) {
    if (rec) {
      rec.connected = false
      rec.status = 'error'
      rec.last_error = err?.message || 'Unable to reach Wazuh Manager API'
      persistStore()
    }
    return {
      connected: false,
      status: 'error',
      message: `Wazuh connection failed: ${err?.message || 'network or TLS error'}. Verify the Wazuh Manager is reachable and agent is installed.`,
      events: store.device_events,
      agents: [],
    }
  }
}

export async function disconnectIntegration(id: string, actor: string) {
  const store = getStore()
  const rec = store.integrations.find((i) => i.id === id)
  if (!rec) return null
  rec.connected = false
  rec.encrypted_token = null
  rec.account_label = null
  rec.last_error = null
  rec.status = rec.configured ? (id === 'virustotal' || id === 'wazuh' ? 'disconnected' : 'awaiting_consent') : 'awaiting_credentials'
  persistStore()
  addAuditLog(actor, 'analyst', 'disconnect', id, `Disconnected ${rec.name}.`)
  return rec
}

export function tryDecryptIntegrationToken(id: string): any | null {
  const store = getStore()
  const rec = store.integrations.find((i) => i.id === id)
  if (!rec?.encrypted_token) return null
  try {
    return JSON.parse(decryptSecret(rec.encrypted_token))
  } catch {
    return null
  }
}
