/**
 * Sentinel AI — centralized API service layer.
 *
 * Every backend call goes through this module so base-URL configuration,
 * pagination headers, JSON parsing, HTTP errors and network failures are
 * handled in one place. The FastAPI list endpoints return a bare JSON array
 * with pagination metadata in `X-*` response headers; `requestList` converts
 * that contract into a predictable `{ data, total, page, totalPages }` object.
 */

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL?.trim()

// In full-stack mode, Express serves both the REST API (/api/*) and the Vite UI
// from the same origin (port 3000). Override with VITE_API_BASE_URL if needed.
export const API_BASE_URL = (
  configuredBaseUrl || '/api'
).replace(/\/+$/, '')

export class ApiError extends Error {
  constructor(message, { status = null, payload = null, cause = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.payload = payload
    this.cause = cause
  }
}

function buildUrl(path, params) {
  const suffix = path.startsWith('/') ? path : `/${path}`
  // `window.location.origin` is only used as the base for relative proxy URLs
  // such as `/api`; absolute `VITE_API_BASE_URL` values ignore it.
  const base =
    typeof window === 'undefined' ? 'http://localhost' : window.location.origin
  const url = new URL(`${API_BASE_URL}${suffix}`, base)

  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value === undefined || value === null || value === '') return

      if (Array.isArray(value)) {
        if (value.length === 0) return
        url.searchParams.set(key, value.join(','))
        return
      }

      url.searchParams.set(key, String(value))
    })
  }

  return url.toString()
}

function extractErrorMessage(payload, response) {
  if (payload && typeof payload === 'object') {
    const detail = payload.detail ?? payload.message
    if (typeof detail === 'string' && detail.trim()) return detail

    // FastAPI validation errors are arrays of { loc, msg, type }.
    if (Array.isArray(detail) && detail.length > 0) {
      return detail
        .map((item) => item?.msg)
        .filter(Boolean)
        .join('; ')
    }
  }

  if (typeof payload === 'string' && payload.trim()) return payload.trim()

  return `The API request failed with HTTP ${response.status} ${
    response.statusText || ''
  }`.trim()
}

async function parseBody(response) {
  const text = await response.text()
  if (!text) return null

  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

async function request(
  path,
  { method = 'GET', params, body, signal, headers = {} } = {},
) {
  const url = buildUrl(path, params)
  const requestHeaders = { Accept: 'application/json', ...headers }

  let response
  try {
    response = await fetch(url, {
      method,
      headers: body === undefined ? requestHeaders : {
        ...requestHeaders,
        'Content-Type': 'application/json',
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    if (error?.name === 'AbortError') throw error

    throw new ApiError(
      'Unable to reach the Sentinel AI API. Confirm the backend is running and the API base URL is correct.',
      { cause: error },
    )
  }

  const payload = await parseBody(response)

  if (!response.ok) {
    throw new ApiError(extractErrorMessage(payload, response), {
      status: response.status,
      payload,
    })
  }

  return { data: payload, response }
}

function readNumber(response, headerName) {
  const raw = response.headers.get(headerName)
  if (raw === null) return null

  const value = Number(raw)
  return Number.isFinite(value) ? value : null
}

export function readPagination(response, requestedLimit = null) {
  const total = readNumber(response, 'X-Total-Count')
  const skip = readNumber(response, 'X-Skip') ?? 0
  const limit = readNumber(response, 'X-Limit') ?? requestedLimit ?? 0
  const page = readNumber(response, 'X-Page') ?? (limit > 0 ? Math.floor(skip / limit) + 1 : 1)
  const totalPages = readNumber(response, 'X-Total-Pages') ?? 0
  const hasMoreHeader = response.headers.get('X-Has-More')

  return {
    total: total ?? 0,
    skip,
    limit,
    page,
    totalPages,
    hasMore: hasMoreHeader === 'true',
  }
}

async function requestList(path, params, options = {}) {
  const { data, response } = await request(path, { ...options, params })

  if (!Array.isArray(data)) {
    throw new ApiError(
      'The API returned an unexpected response. A list of records was expected.',
      { status: response.status, payload: data },
    )
  }

  return {
    data,
    ...readPagination(response, params?.limit ?? options.limit),
  }
}

/**
 * Maps the backend primary key (`id`, numeric) and business key (`alert_id`,
 * e.g. `ALT-0001`) into the shape the existing UI already expects. Keeping
 * `id` equal to the business key preserves every existing `/alerts/:id` route,
 * graph node id and React list key while `dbId` still exposes the numeric row.
 */
export function normalizeAlert(alert) {
  if (!alert || typeof alert !== 'object') return alert

  return {
    ...alert,
    id: alert.alert_id ?? alert.id,
    alert_id: alert.alert_id ?? alert.id,
    dbId: typeof alert.id === 'number' ? alert.id : alert.dbId ?? null,
  }
}

export function normalizeAction(action) {
  if (!action || typeof action !== 'object') return action

  return {
    ...action,
    id: action.id,
    alertId: action.alert_id,
    timestamp: action.created_at,
    result: action.execution_result,
    approvalStatus: action.approval_status,
    recommendedAction: action.recommended_action,
    actionTaken: action.action_taken,
  }
}

function normalizeConnection(connection) {
  return connection
}

export function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message
  if (error?.message) return error.message
  return 'An unexpected error occurred while loading data.'
}

export async function getAlerts(params = {}, options = {}) {
  const result = await requestList('/alerts', params, options)

  return {
    ...result,
    data: result.data.map(normalizeAlert),
  }
}

export async function getAlert(alertId, options = {}) {
  const { data } = await request(
    `/alerts/${encodeURIComponent(alertId)}`,
    options,
  )

  return normalizeAlert(data)
}

export async function getAlertCount(params = {}, options = {}) {
  const result = await getAlerts({ ...params, limit: 1, skip: 0 }, options)
  return result.total
}

export async function getDashboardStats(options = {}) {
  const { data } = await request('/dashboard/stats', options)
  return data
}

export async function getEntities(params = {}, options = {}) {
  const { data } = await request('/entities', { ...options, params })

  if (!Array.isArray(data)) {
    throw new ApiError('The API returned an unexpected entity response.')
  }

  return data
}

export async function getEntity(entityId, params = {}, options = {}) {
  const { data, response } = await request(
    `/entities/${encodeURIComponent(entityId)}`,
    { ...options, params },
  )

  const alerts = Array.isArray(data?.alerts)
    ? data.alerts.map(normalizeAlert)
    : []

  return {
    ...data,
    // `data` keeps the paged alert list shape used by other list helpers,
    // while `alerts` mirrors the backend response field.
    data: alerts,
    alerts,
    ...readPagination(response, params.limit),
  }
}

export async function getConnections(params = {}, options = {}) {
  const result = await requestList('/connections', params, options)

  return {
    ...result,
    data: result.data.map(normalizeConnection),
  }
}

export async function getRemediationActions(params = {}, options = {}) {
  const result = await requestList('/remediation/actions', params, options)

  return {
    ...result,
    data: result.data.map(normalizeAction),
  }
}

export async function createRemediationAction(payload, options = {}) {
  const { data } = await request('/remediation/actions', {
    ...options,
    method: 'POST',
    body: payload,
  })

  return normalizeAction(data)
}

export async function updateRemediationStatus(alertId, payload, options = {}) {
  const { data } = await request(
    `/remediation/alerts/${encodeURIComponent(alertId)}/status`,
    {
      ...options,
      method: 'PATCH',
      body: payload,
    },
  )

  return normalizeAlert(data)
}

export async function correlateAlerts(alertIds, options = {}) {
  const { data } = await request('/correlate', {
    ...options,
    method: 'POST',
    body: { alert_ids: alertIds },
  })

  return data
}

export async function getAiSummary(options = {}) {
  const { data } = await request('/ai/summary', options)
  return data
}

export async function getAiIncidents(params = {}, options = {}) {
  return requestList('/ai/incidents', params, options)
}

export async function getAiIncident(incidentId, options = {}) {
  const { data } = await request(
    `/ai/incidents/${encodeURIComponent(incidentId)}`,
    options,
  )
  return data
}

export async function getAiAlertAnalysis(alertId, options = {}) {
  const { data } = await request(
    `/ai/alerts/${encodeURIComponent(alertId)}/analysis`,
    options,
  )
  return data
}

export async function recomputeAiAnalysis(options = {}) {
  const { data } = await request('/ai/recompute', {
    ...options,
    method: 'POST',
  })
  return data
}

// ── Part 6B RAG Assistant ───────────────────────────────────────────────
export async function getAiStatus(options = {}) {
  const { data } = await request('/ai/status', options)
  return data
}

export async function askAiAssistant(message, topK = 5, options = {}) {
  const { data } = await request('/ai/chat', {
    ...options,
    method: 'POST',
    body: { message, top_k: topK },
  })
  return data
}

export async function explainAlertWithAi(alertId, options = {}) {
  const { data } = await request(
    `/ai/alerts/${encodeURIComponent(alertId)}/explain`,
    { ...options, method: 'POST' },
  )
  return data
}

// ── Unified Security Scanner & 4 Domains ────────────────────────────────
function authHeaders() {
  try {
    const token = localStorage.getItem('sentinel_auth_token')
    return token ? { Authorization: `Bearer ${token}` } : {}
  } catch {
    return {}
  }
}

export async function scanText(payload, options = {}) {
  const { data } = await request('/scan/text', {
    ...options,
    method: 'POST',
    body: payload,
    headers: { ...authHeaders(), ...(options.headers || {}) },
  })
  return data
}

export async function scanEmlFile(file) {
  const form = new FormData()
  form.append('file', file)
  const response = await fetch(`${API_BASE_URL}/scan/eml`, {
    method: 'POST',
    headers: authHeaders(),
    body: form,
  })
  const body = await parseBody(response)
  if (!response.ok) {
    throw new ApiError(extractErrorMessage(body, response), {
      status: response.status,
      payload: body,
    })
  }
  return body
}

export async function scanScreenshotFile(file, platform = 'Scanner', notes = '') {
  const form = new FormData()
  form.append('file', file)
  form.append('platform', platform)
  if (notes) form.append('notes', notes)
  const response = await fetch(`${API_BASE_URL}/scan/screenshot`, {
    method: 'POST',
    headers: authHeaders(),
    body: form,
  })
  const body = await parseBody(response)
  if (!response.ok) {
    throw new ApiError(extractErrorMessage(body, response), {
      status: response.status,
      payload: body,
    })
  }
  return body
}

export async function getScans(params = {}, options = {}) {
  const { data } = await request('/scans', { ...options, params })
  return Array.isArray(data) ? data : []
}

export async function deleteScan(scanId) {
  const { data } = await request(`/scans/${encodeURIComponent(scanId)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
  return data
}

// ── Cross-Platform Unified Threats ──────────────────────────────────────
export async function getUnifiedThreats(options = {}) {
  const { data } = await request('/unified-threats', options)
  return Array.isArray(data) ? data : []
}

export async function getUnifiedThreat(id, options = {}) {
  const { data } = await request(`/unified-threats/${encodeURIComponent(id)}`, options)
  return data
}

export async function updateUnifiedThreatStatus(id, status) {
  const { data } = await request(`/unified-threats/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: { status },
    headers: authHeaders(),
  })
  return data
}

export async function getUnifiedGraphOverlay(options = {}) {
  const { data } = await request('/unified-threats-graph', options)
  return data
}

// ── Official Integrations & Threat Intel ────────────────────────────────
export async function getIntegrations(options = {}) {
  const { data } = await request('/integrations', options)
  return Array.isArray(data) ? data : []
}

export async function getOAuthAuthorizeUrl(provider) {
  const { data } = await request(`/integrations/${encodeURIComponent(provider)}/authorize`, {
    headers: authHeaders(),
  })
  return data
}

export async function disconnectIntegration(provider) {
  const { data } = await request(`/integrations/${encodeURIComponent(provider)}/disconnect`, {
    method: 'POST',
    headers: authHeaders(),
  })
  return data
}

export async function lookupThreatIntel(type, value) {
  const { data } = await request('/threat-intel/lookup', {
    method: 'POST',
    body: { type, value },
    headers: authHeaders(),
  })
  return data
}

// ── Device Security (Wazuh) ─────────────────────────────────────────────
export async function getDeviceEvents(options = {}) {
  const { data } = await request('/device/events', options)
  return data
}

export async function syncDeviceEvents() {
  const { data } = await request('/device/sync', {
    method: 'POST',
    headers: authHeaders(),
  })
  return data
}

// ── Settings, Audit Logs, Reports & Auth ────────────────────────────────
export async function getSettings(options = {}) {
  const { data } = await request('/settings', options)
  return data
}

export async function updateSettings(payload) {
  const { data } = await request('/settings', {
    method: 'PATCH',
    body: payload,
    headers: authHeaders(),
  })
  return data
}

export async function pruneRetention() {
  const { data } = await request('/settings/retention/prune', {
    method: 'POST',
    headers: authHeaders(),
  })
  return data
}

export async function getAuditLogs(options = {}) {
  const { data } = await request('/audit-logs', options)
  return Array.isArray(data) ? data : []
}

export async function loginAccount(email, password) {
  const { data } = await request('/auth/login', {
    method: 'POST',
    body: { email, password },
  })
  if (data?.token) {
    localStorage.setItem('sentinel_auth_token', data.token)
  }
  return data
}

export async function registerAccount(name, email, password) {
  const { data } = await request('/auth/register', {
    method: 'POST',
    body: { name, email, password },
  })
  if (data?.token) {
    localStorage.setItem('sentinel_auth_token', data.token)
  }
  return data
}

export async function getCurrentUser() {
  const { data } = await request('/auth/me', { headers: authHeaders() })
  return data
}

export function logoutAccount() {
  try {
    localStorage.removeItem('sentinel_auth_token')
  } catch {
    // ignore storage errors
  }
}

