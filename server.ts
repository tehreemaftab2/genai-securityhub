import 'dotenv/config'
import express, { type Request, type Response, type NextFunction } from 'express'
import cors from 'cors'
import multer from 'multer'
import path from 'node:path'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import {
  generateId,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from './server/crypto.js'
import { parseEmlBuffer } from './server/eml.js'
import { analyzeThreatSignals, extractIndicators } from './server/indicators.js'
import {
  explainAlertWithAi,
  extractTextFromScreenshot,
  generateScanExplanation,
  getAiEngineStatus,
  runRagChat,
} from './server/gemini.js'
import { buildUnifiedGraphOverlay, correlateObservation } from './server/correlation.js'
import {
  buildOAuthAuthorizeUrl,
  consumeOAuthState,
  disconnectIntegration,
  exchangeOAuthCode,
  getPublicIntegrations,
  lookupVirusTotal,
  syncWazuhEvents,
} from './server/integrations.js'
import {
  addAuditLog,
  getStore,
  initStore,
  persistStore,
  type AlertRecord,
  type ScanObservation,
} from './server/store.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const PORT = Number(process.env.PORT || 3000)

const RISK_ORDER: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 }

function setPaginationHeaders(res: Response, total: number, skip: number, limit: number) {
  const safeLimit = Math.max(1, limit)
  const page = Math.floor(skip / safeLimit) + 1
  const totalPages = Math.max(1, Math.ceil(total / safeLimit))
  res.setHeader('X-Total-Count', String(total))
  res.setHeader('X-Skip', String(skip))
  res.setHeader('X-Limit', String(safeLimit))
  res.setHeader('X-Page', String(page))
  res.setHeader('X-Total-Pages', String(totalPages))
  res.setHeader('X-Has-More', String(skip + safeLimit < total))
  res.setHeader(
    'Access-Control-Expose-Headers',
    'X-Total-Count, X-Skip, X-Limit, X-Page, X-Total-Pages, X-Has-More',
  )
}

function getOptionalUser(req: Request) {
  const auth = req.headers.authorization
  if (auth?.startsWith('Bearer ')) {
    return verifySessionToken(auth.slice(7))
  }
  return null
}

function getActorInfo(req: Request) {
  const user = getOptionalUser(req)
  if (user) return { id: user.sub, email: user.email, name: user.name, role: user.role }
  return { id: 'USR-ADMIN', email: 'analyst@sentinel.local', name: 'Alex Rivera', role: 'analyst' as const }
}

const uploadEml = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase()
    if (ext === '.eml' || file.mimetype === 'message/rfc822' || file.mimetype === 'text/plain') {
      cb(null, true)
    } else {
      cb(new Error('Only .eml email message files are accepted.'))
    }
  },
})

const uploadImage = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('Only PNG, JPEG, WEBP, or GIF screenshots are accepted.'))
    }
  },
})

async function createAndCorrelateScan(params: {
  owner_id: string
  platform: ScanObservation['platform']
  source_type: ScanObservation['source_type']
  title: string
  content: string
  sender?: string
  target?: string
  filename?: string
  ocr_text?: string
  email_auth?: ScanObservation['email_auth']
  extraRiskPoints?: number
  extraSignals?: ScanObservation['signals']
  checkVirusTotal?: boolean
}) {
  const store = getStore()
  const fullText = [
    params.title,
    params.sender,
    params.target,
    params.content,
    params.ocr_text,
    params.email_auth?.from,
    params.email_auth?.reply_to,
    params.email_auth?.subject,
  ]
    .filter(Boolean)
    .join('\n')

  const indicators = extractIndicators(fullText)
  if (params.email_auth?.attachments) {
    for (const att of params.email_auth.attachments) {
      if (att.sha256) {
        indicators.push({
          type: 'sha256',
          value: att.sha256,
          normalized: att.sha256,
          label: `Attachment: ${att.filename}`,
          suspicious: att.risky,
          reason: att.risky ? `Risky attachment extension (${att.filename})` : undefined,
        })
      }
    }
  }

  const analysis = analyzeThreatSignals(fullText, params.platform, indicators)
  const mergedSignals = [...(params.extraSignals || []), ...analysis.signals]
  const rawScore = Math.min(99, analysis.score + (params.extraRiskPoints || 0))
  const riskLevel: ScanObservation['risk_level'] =
    rawScore >= 75 ? 'Critical' : rawScore >= 50 ? 'High' : rawScore >= 25 ? 'Medium' : 'Low'

  let vtSummary: ScanObservation['vt_summary'] = undefined
  if (params.checkVirusTotal && process.env.VIRUSTOTAL_API_KEY) {
    const primary = indicators.find((i) => ['url', 'domain', 'ip', 'sha256'].includes(i.type))
    if (primary) {
      const vtType = primary.type === 'sha256' ? 'hash' : (primary.type as 'url' | 'domain' | 'ip')
      const vtRes: any = await lookupVirusTotal(vtType, primary.normalized)
      vtSummary = {
        queried: Boolean(vtRes.queried),
        malicious: vtRes.malicious || 0,
        suspicious: vtRes.suspicious || 0,
        harmless: vtRes.harmless || 0,
        detail: vtRes.message || (vtRes.queried ? `${vtRes.malicious} malicious / ${vtRes.suspicious} suspicious detections` : undefined),
      }
    }
  }

  const verdict: ScanObservation['verdict'] =
    vtSummary && vtSummary.malicious >= 3
      ? 'Confirmed Malicious'
      : rawScore >= 25
        ? 'Suspicious'
        : indicators.length > 0
          ? 'Unverified'
          : 'Low Risk'

  const { explanation, mode } = await generateScanExplanation({
    platform: params.platform,
    content: params.content || params.ocr_text || '',
    classification: analysis.classification,
    verdict,
    score: rawScore,
    signals: mergedSignals,
    indicators,
  })

  const obs: ScanObservation = {
    id: generateId('SCN'),
    owner_id: params.owner_id,
    platform: params.platform,
    source_type: params.source_type,
    title: (params.title || `${params.platform} ${params.source_type} scan`).slice(0, 140),
    content_preview: (params.content || params.ocr_text || '').slice(0, 1200),
    sender: params.sender,
    target: params.target,
    filename: params.filename,
    ocr_text: params.ocr_text,
    email_auth: params.email_auth,
    indicators,
    signals: mergedSignals,
    classification: analysis.classification,
    verdict,
    risk_score: rawScore,
    risk_level: riskLevel,
    confidence: Math.min(96, analysis.confidence + (vtSummary?.queried ? 8 : 0)),
    explanation,
    recommendations: analysis.recommendations,
    ai_mode: mode,
    vt_summary: vtSummary,
    created_at: new Date().toISOString(),
  }

  store.scans.unshift(obs)
  const correlation = await correlateObservation(obs)
  persistStore()

  return { scan: obs, correlation }
}

async function startServer() {
  await initStore()
  const app = express()

  app.use(cors({ origin: true, credentials: true }))
  app.use(express.json({ limit: '4mb' }))

  // Health & root
  app.get('/health', (_req, res) => {
    const store = getStore()
    res.json({
      status: 'ok',
      database: 'reachable',
      alerts: store.alerts.length,
      entities: store.entities.length,
      unified_threats: store.unified_threats.length,
      gemini_configured: Boolean(process.env.GEMINI_API_KEY),
    })
  })

  // ── Authentication & RBAC ──────────────────────────────────────────────
  app.post('/api/auth/register', async (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      name: z.string().min(2).max(80),
      password: z.string().min(8).max(120),
    })
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) return res.status(422).json({ detail: parsed.error.issues.map((i) => i.message).join('; ') })
    const store = getStore()
    const email = parsed.data.email.toLowerCase()
    if (store.users.some((u) => u.email === email)) {
      return res.status(409).json({ detail: 'An account with this email already exists.' })
    }
    const user = {
      id: generateId('USR'),
      email,
      name: parsed.data.name,
      role: 'analyst' as const,
      password_hash: await hashPassword(parsed.data.password),
      created_at: new Date().toISOString(),
    }
    store.users.push(user)
    persistStore()
    addAuditLog(user.email, user.role, 'register', 'auth', 'Registered new analyst account.')
    const token = signSessionToken({ sub: user.id, email: user.email, name: user.name, role: user.role })
    res.status(201).json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    })
  })

  app.post('/api/auth/login', async (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    })
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) return res.status(422).json({ detail: 'Valid email and password are required.' })
    const store = getStore()
    const user = store.users.find((u) => u.email === parsed.data.email.toLowerCase())
    if (!user || !(await verifyPassword(parsed.data.password, user.password_hash))) {
      return res.status(401).json({ detail: 'Invalid email or password.' })
    }
    const token = signSessionToken({ sub: user.id, email: user.email, name: user.name, role: user.role })
    addAuditLog(user.email, user.role, 'login', 'auth', 'Signed in to Sentinel AI.')
    res.json({
      token,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    })
  })

  app.get('/api/auth/me', (req, res) => {
    const user = getOptionalUser(req)
    if (!user) return res.json({ authenticated: false, user: null })
    res.json({ authenticated: true, user: { id: user.sub, email: user.email, name: user.name, role: user.role } })
  })

  // ── Existing Sentinel AI Endpoints (100% compatible) ──────────────────
  app.get('/api/dashboard/stats', (_req, res) => {
    const store = getStore()
    const attackers = store.entities.filter((e) => e.entity_type === 'attacker').length
    const victims = store.entities.filter((e) => e.entity_type === 'victim').length
    const highRisk = store.alerts.filter((a) => a.risk_level === 'Critical' || a.risk_level === 'High').length
    const resolved = store.alerts.filter((a) => a.status === 'Resolved' || a.status === 'Auto-Resolved').length
    const open = store.alerts.filter((a) => a.status === 'Open').length
    const investigating = store.alerts.filter((a) => a.status === 'Investigating').length
    res.json({
      total_alerts: store.alerts.length,
      total_attackers: attackers,
      total_victims: victims,
      high_risk_alerts: highRisk,
      resolved_alerts: resolved,
      open_alerts: open,
      investigating_alerts: investigating,
      unified_threats_count: store.unified_threats.length,
      scans_count: store.scans.length,
      connected_integrations: store.integrations.filter((i) => i.connected).length,
      device_events_count: store.device_events.length,
    })
  })

  app.get('/api/alerts', (req, res) => {
    const store = getStore()
    const skip = Math.max(0, Number(req.query.skip || 0))
    const limit = Math.min(500, Math.max(1, Number(req.query.limit || 20)))
    const riskLevel = req.query.risk_level ? String(req.query.risk_level) : ''
    const riskLevels = req.query.risk_levels
      ? String(req.query.risk_levels).split(',').map((s) => s.trim()).filter(Boolean)
      : []
    const status = req.query.status ? String(req.query.status) : ''
    const attackerId = req.query.attacker_id ? String(req.query.attacker_id) : ''
    const victimId = req.query.victim_id ? String(req.query.victim_id) : ''
    const channel = req.query.channel ? String(req.query.channel) : ''
    const search = req.query.search ? String(req.query.search).trim().toLowerCase() : ''
    const sort = req.query.sort === 'risk' ? 'risk' : 'newest'

    let items = store.alerts.filter((a) => {
      if (riskLevel && a.risk_level !== riskLevel) return false
      if (riskLevels.length > 0 && !riskLevels.includes(a.risk_level)) return false
      if (status && a.status !== status) return false
      if (attackerId && a.attacker_id !== attackerId) return false
      if (victimId && a.victim_id !== victimId) return false
      if (channel && a.channel !== channel) return false
      if (search) {
        const hay = `${a.alert_id} ${a.title} ${a.summary} ${a.attacker_id} ${a.victim_id} ${a.channel} ${a.source}`.toLowerCase()
        if (!hay.includes(search)) return false
      }
      return true
    })

    items = [...items].sort((a, b) => {
      if (sort === 'risk') {
        const diff = (RISK_ORDER[a.risk_level] ?? 9) - (RISK_ORDER[b.risk_level] ?? 9)
        if (diff !== 0) return diff
      }
      return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    })

    setPaginationHeaders(res, items.length, skip, limit)
    res.json(items.slice(skip, skip + limit))
  })

  app.get('/api/alerts/:alertId', (req, res) => {
    const store = getStore()
    const alert = store.alerts.find((a) => a.alert_id === req.params.alertId)
    if (!alert) return res.status(404).json({ detail: `Alert ${req.params.alertId} not found.` })
    res.json(alert)
  })

  app.get('/api/entities', (req, res) => {
    const store = getStore()
    const entityType = req.query.entity_type ? String(req.query.entity_type) : ''
    const items = entityType
      ? store.entities.filter((e) => e.entity_type === entityType)
      : store.entities
    res.json(items)
  })

  app.get('/api/entities/:entityId', (req, res) => {
    const store = getStore()
    const entity = store.entities.find((e) => e.entity_id === req.params.entityId)
    if (!entity) return res.status(404).json({ detail: 'Entity not found.' })
    const skip = Math.max(0, Number(req.query.skip || 0))
    const limit = Math.min(500, Math.max(1, Number(req.query.limit || 20)))
    const linked = store.alerts
      .filter((a) => a.attacker_id === entity.entity_id || a.victim_id === entity.entity_id)
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    setPaginationHeaders(res, linked.length, skip, limit)
    res.json({
      ...entity,
      alerts: linked.slice(skip, skip + limit),
      alert_total: linked.length,
    })
  })

  app.get('/api/connections', (req, res) => {
    const store = getStore()
    const skip = Math.max(0, Number(req.query.skip || 0))
    const limit = Math.min(1000, Math.max(1, Number(req.query.limit || 50)))
    const alertId = req.query.alert_id ? String(req.query.alert_id) : ''
    const alertIds = req.query.alert_ids
      ? new Set(String(req.query.alert_ids).split(',').map((s) => s.trim()).filter(Boolean))
      : null
    const entityId = req.query.entity_id ? String(req.query.entity_id) : ''
    const relType = req.query.relationship_type ? String(req.query.relationship_type) : ''

    const items = store.connections.filter((c) => {
      if (alertId && c.alert_id !== alertId) return false
      if (alertIds && !alertIds.has(c.alert_id)) return false
      if (entityId && c.source_entity_id !== entityId && c.target_entity_id !== entityId) return false
      if (relType && c.relationship_type !== relType) return false
      return true
    })

    setPaginationHeaders(res, items.length, skip, limit)
    res.json(items.slice(skip, skip + limit))
  })

  app.get('/api/connections/:connectionId', (req, res) => {
    const store = getStore()
    const conn = store.connections.find((c) => c.id === Number(req.params.connectionId))
    if (!conn) return res.status(404).json({ detail: 'Connection not found.' })
    res.json(conn)
  })

  app.post('/api/correlate', (req, res) => {
    const store = getStore()
    const alertIds: string[] = Array.isArray(req.body?.alert_ids) ? req.body.alert_ids : []
    if (alertIds.length === 0) return res.status(422).json({ detail: 'Provide at least one alert_id.' })
    const inputs = alertIds.map((id) => store.alerts.find((a) => a.alert_id === id)).filter(Boolean) as AlertRecord[]
    if (inputs.length === 0) return res.status(404).json({ detail: 'No matching input alerts found.' })

    const pairs = new Set(inputs.map((a) => `${a.attacker_id}::${a.victim_id}`))
    const related = store.alerts.filter((a) => pairs.has(`${a.attacker_id}::${a.victim_id}`))
    const channels = [...new Set(related.map((a) => a.channel))]
    const highestRisk = related.reduce(
      (best, cur) => ((RISK_ORDER[cur.risk_level] ?? 9) < (RISK_ORDER[best] ?? 9) ? cur.risk_level : best),
      related[0].risk_level,
    )

    res.json({
      method: 'DETERMINISTIC_DEMO',
      input_alert_ids: alertIds,
      related_alerts: related,
      shared_attackers: [...new Set(related.map((a) => a.attacker_id))],
      shared_victims: [...new Set(related.map((a) => a.victim_id))],
      channels,
      highest_risk: highestRisk,
      note: 'Deterministic field match on attacker_id + victim_id. For multi-platform URL/domain/IP/hash correlation, see /api/unified-threats.',
    })
  })

  app.get('/api/remediation/actions', (req, res) => {
    const store = getStore()
    const skip = Math.max(0, Number(req.query.skip || 0))
    const limit = Math.min(500, Math.max(1, Number(req.query.limit || 20)))
    const alertId = req.query.alert_id ? String(req.query.alert_id) : ''
    const alertIds = req.query.alert_ids
      ? new Set(String(req.query.alert_ids).split(',').map((s) => s.trim()).filter(Boolean))
      : null
    const approvalStatus = req.query.approval_status ? String(req.query.approval_status) : ''

    const items = store.action_logs
      .filter((a) => {
        if (alertId && a.alert_id !== alertId) return false
        if (alertIds && !alertIds.has(a.alert_id)) return false
        if (approvalStatus && a.approval_status !== approvalStatus) return false
        return true
      })
      .sort((a, b) => b.id - a.id)

    setPaginationHeaders(res, items.length, skip, limit)
    res.json(items.slice(skip, skip + limit))
  })

  app.post('/api/remediation/actions', (req, res) => {
    const store = getStore()
    const alert = store.alerts.find((a) => a.alert_id === req.body?.alert_id)
    if (!alert) return res.status(404).json({ detail: 'Alert not found.' })
    const nextId = store.action_logs.reduce((m, x) => Math.max(m, x.id), 0) + 1
    const entry = {
      id: nextId,
      alert_id: alert.alert_id,
      recommended_action: String(req.body.recommended_action || 'Analyst review'),
      action_taken: String(req.body.action_taken || req.body.recommended_action || 'Recorded'),
      approval_status: String(req.body.approval_status || 'Approved'),
      execution_result: String(req.body.execution_result || 'Recorded as simulated remediation action.'),
      created_at: new Date().toISOString(),
    }
    store.action_logs.unshift(entry)
    persistStore()
    const actor = getActorInfo(req)
    addAuditLog(actor.email, actor.role, 'remediation_action', alert.alert_id, `${entry.approval_status}: ${entry.action_taken}`)
    res.status(201).json(entry)
  })

  app.patch('/api/remediation/alerts/:alertId/status', (req, res) => {
    const store = getStore()
    const alert = store.alerts.find((a) => a.alert_id === req.params.alertId)
    if (!alert) return res.status(404).json({ detail: 'Alert not found.' })
    const newStatus = String(req.body?.status || '')
    if (!newStatus) return res.status(422).json({ detail: 'status is required.' })
    alert.status = newStatus
    alert.updated_at = new Date().toISOString()
    persistStore()
    const actor = getActorInfo(req)
    addAuditLog(actor.email, actor.role, 'alert_status_update', alert.alert_id, `Status changed to ${newStatus}`)
    res.json(alert)
  })

  // ── Existing Part 6A & 6B AI Endpoints ────────────────────────────────
  app.get('/api/ai/summary', (_req, res) => {
    const store = getStore()
    const summary = store.ai_analysis?.payload?.summary
    if (!summary) {
      return res.status(404).json({ detail: 'No AI analysis snapshot available.' })
    }
    res.json({
      ...summary,
      unified_cross_platform_threats: store.unified_threats.length,
    })
  })

  app.get('/api/ai/incidents', (req, res) => {
    const store = getStore()
    const skip = Math.max(0, Number(req.query.skip || 0))
    const limit = Math.min(200, Math.max(1, Number(req.query.limit || 20)))
    const riskLevel = req.query.risk_level ? String(req.query.risk_level) : ''
    const channel = req.query.channel ? String(req.query.channel) : ''
    const search = req.query.search ? String(req.query.search).trim().toLowerCase() : ''
    const sort = req.query.sort === 'newest' ? 'newest' : 'risk'

    let items: any[] = store.ai_analysis?.payload?.incidents || []
    items = items.filter((inc) => {
      if (riskLevel && inc.combined_risk !== riskLevel) return false
      if (channel && !(inc.channels || []).includes(channel)) return false
      if (search) {
        const hay = `${inc.incident_id} ${(inc.attacker_ids || []).join(' ')} ${(inc.victim_ids || []).join(' ')} ${(inc.channels || []).join(' ')} ${inc.grouping_explanation || ''}`.toLowerCase()
        if (!hay.includes(search)) return false
      }
      return true
    })
    items = [...items].sort((a, b) =>
      sort === 'newest'
        ? new Date(b.first_seen).getTime() - new Date(a.first_seen).getTime()
        : (b.risk_score || 0) - (a.risk_score || 0),
    )

    setPaginationHeaders(res, items.length, skip, limit)
    res.json(items.slice(skip, skip + limit))
  })

  app.get('/api/ai/incidents/:incidentId', (req, res) => {
    const store = getStore()
    const inc = (store.ai_analysis?.payload?.incidents || []).find(
      (i: any) => i.incident_id === req.params.incidentId,
    )
    if (!inc) return res.status(404).json({ detail: 'Incident not found.' })
    res.json(inc)
  })

  app.get('/api/ai/alerts/:alertId/analysis', (req, res) => {
    const store = getStore()
    const analysis = store.ai_analysis?.payload?.alerts?.[req.params.alertId]
    if (!analysis) {
      return res.status(404).json({ detail: `No AI analysis found for ${req.params.alertId}.` })
    }
    res.json(analysis)
  })

  app.post('/api/ai/recompute', (_req, res) => {
    const start = Date.now()
    const store = getStore()
    const incidents = store.ai_analysis?.payload?.incidents || []
    res.json({
      analysis_version: store.ai_analysis?.analysis_version || 'explainable-ai-v1',
      alerts_analyzed: store.alerts.length,
      incidents_found: incidents.length,
      anomalies_flagged: store.ai_analysis?.anomalies_flagged || 0,
      unified_threats: store.unified_threats.length,
      duration_ms: Date.now() - start,
    })
  })

  app.get('/api/ai/status', (_req, res) => {
    res.json(getAiEngineStatus())
  })

  app.post('/api/ai/chat', async (req, res) => {
    const message = String(req.body?.message || '').trim()
    const topK = Number(req.body?.top_k || 5)
    if (!message) return res.status(422).json({ detail: 'Message cannot be empty.' })
    if (message.length > 1000) return res.status(422).json({ detail: 'Message must be 1,000 characters or fewer.' })
    try {
      const result = await runRagChat(message, topK)
      res.json(result)
    } catch (err: any) {
      res.status(err?.status || 500).json({ detail: err?.message || 'AI chat failed.' })
    }
  })

  app.post('/api/ai/alerts/:alertId/explain', async (req, res) => {
    const store = getStore()
    const alert = store.alerts.find((a) => a.alert_id === req.params.alertId)
    if (!alert) return res.status(404).json({ detail: 'Alert not found.' })
    try {
      const result = await explainAlertWithAi(alert)
      res.json(result)
    } catch (err: any) {
      res.status(500).json({ detail: err?.message || 'Alert explanation failed.' })
    }
  })

  // ── Unified Security Scanner & 4 Security Domains ─────────────────────
  app.post('/api/scan/text', async (req, res) => {
    const schema = z.object({
      platform: z.enum(['Email', 'Gmail', 'Outlook', 'WhatsApp', 'Instagram', 'Facebook', 'Scanner', 'Endpoint']).default('Scanner'),
      source_type: z.enum(['manual_text', 'url', 'domain', 'ip', 'hash', 'profile_link']).default('manual_text'),
      title: z.string().max(160).optional(),
      content: z.string().min(1).max(20000),
      sender: z.string().max(200).optional(),
      target: z.string().max(200).optional(),
      check_virustotal: z.boolean().optional(),
    })
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) return res.status(422).json({ detail: parsed.error.issues.map((i) => i.message).join('; ') })
    const actor = getActorInfo(req)

    const result = await createAndCorrelateScan({
      owner_id: actor.id,
      platform: parsed.data.platform,
      source_type: parsed.data.source_type,
      title: parsed.data.title || `${parsed.data.platform} ${parsed.data.source_type.replace('_', ' ')} analysis`,
      content: parsed.data.content,
      sender: parsed.data.sender,
      target: parsed.data.target,
      checkVirusTotal: Boolean(parsed.data.check_virustotal),
    })

    addAuditLog(actor.email, actor.role, 'scan_text', result.scan.id, `${parsed.data.platform} scan scored ${result.scan.risk_score}/100 (${result.scan.risk_level})`)
    res.status(201).json(result)
  })

  app.post('/api/scan/eml', uploadEml.single('file'), async (req, res) => {
    if (!req.file) return res.status(422).json({ detail: 'Upload a .eml file under field "file".' })
    const actor = getActorInfo(req)
    try {
      const parsed = await parseEmlBuffer(req.file.buffer)
      const extraSignals: ScanObservation['signals'] = []
      let extraPoints = 0
      if (parsed.spoofingDetected) {
        extraPoints += 25
        for (const reason of parsed.spoofingReasons) {
          extraSignals.push({
            category: 'Email Spoofing / Auth',
            label: 'SPF/DKIM/DMARC or sender mismatch',
            severity: 'High',
            weight: 18,
            evidence: reason,
          })
        }
      }
      const riskyAtts = parsed.attachments.filter((a) => a.risky)
      if (riskyAtts.length > 0) {
        extraPoints += 25
        extraSignals.push({
          category: 'Risky Attachment',
          label: `${riskyAtts.length} risky attachment(s) detected`,
          severity: 'High',
          weight: 25,
          evidence: riskyAtts.map((a) => `${a.filename} (${a.size} bytes)`).join(', '),
        })
      }

      const result = await createAndCorrelateScan({
        owner_id: actor.id,
        platform: 'Email',
        source_type: 'eml_file',
        title: `EML: ${parsed.subject}`,
        content: parsed.textBody,
        sender: parsed.from,
        target: parsed.to,
        filename: req.file.originalname,
        extraRiskPoints: extraPoints,
        extraSignals,
        email_auth: {
          from: parsed.from,
          reply_to: parsed.replyTo,
          return_path: parsed.returnPath,
          subject: parsed.subject,
          spf: parsed.spf,
          dkim: parsed.dkim,
          dmarc: parsed.dmarc,
          spoofing_detected: parsed.spoofingDetected,
          spoofing_reasons: parsed.spoofingReasons,
          attachments: parsed.attachments,
        },
        checkVirusTotal: true,
      })

      addAuditLog(actor.email, actor.role, 'scan_eml', result.scan.id, `Safely parsed ${req.file.originalname} (SPF=${parsed.spf}, DKIM=${parsed.dkim}, DMARC=${parsed.dmarc})`)
      res.status(201).json(result)
    } catch (err: any) {
      res.status(400).json({ detail: `Failed to parse .eml file: ${err?.message || 'invalid MIME structure'}` })
    }
  })

  app.post('/api/scan/screenshot', uploadImage.single('file'), async (req, res) => {
    if (!req.file) return res.status(422).json({ detail: 'Upload a PNG, JPEG, WEBP, or GIF image under field "file".' })
    const actor = getActorInfo(req)
    const platform = (['Email', 'Gmail', 'Outlook', 'WhatsApp', 'Instagram', 'Facebook', 'Scanner'].includes(
      String(req.body?.platform || ''),
    )
      ? String(req.body.platform)
      : 'Scanner') as ScanObservation['platform']

    const base64 = req.file.buffer.toString('base64')
    const ocr = await extractTextFromScreenshot(base64, req.file.mimetype, platform)

    const fallbackText = String(req.body?.notes || '').trim()
    const combinedText = [ocr.text, ocr.summary, fallbackText].filter(Boolean).join('\n')

    if (!ocr.text && !fallbackText) {
      return res.status(200).json({
        ocr_status: 'unavailable',
        message: ocr.error || 'Screenshot OCR requires GEMINI_API_KEY configured on the server.',
        filename: req.file.originalname,
        scan: null,
        correlation: { unifiedThreat: null, created: false, matchedIndicators: [] },
      })
    }

    const extraSignals: ScanObservation['signals'] = (ocr.suspicious_visual_cues || []).map((cue) => ({
      category: 'Visual Forensics',
      label: 'Suspicious visual cue detected',
      severity: 'Medium',
      weight: 12,
      evidence: cue,
    }))

    const result = await createAndCorrelateScan({
      owner_id: actor.id,
      platform,
      source_type: 'screenshot_ocr',
      title: `Screenshot: ${req.file.originalname}`,
      content: fallbackText,
      ocr_text: ocr.text || ocr.summary || '',
      filename: req.file.originalname,
      extraSignals,
      checkVirusTotal: true,
    })

    addAuditLog(actor.email, actor.role, 'scan_screenshot', result.scan.id, `Processed ${req.file.originalname} via ${ocr.method}`)
    res.status(201).json({ ocr_status: ocr.method, ...result })
  })

  app.get('/api/scans', (req, res) => {
    const store = getStore()
    const platform = req.query.platform ? String(req.query.platform) : ''
    const items = platform
      ? store.scans.filter((s) => s.platform.toLowerCase() === platform.toLowerCase())
      : store.scans
    res.json(items)
  })

  app.delete('/api/scans/:id', (req, res) => {
    const store = getStore()
    const idx = store.scans.findIndex((s) => s.id === req.params.id)
    if (idx === -1) return res.status(404).json({ detail: 'Scan not found.' })
    store.scans.splice(idx, 1)
    persistStore()
    res.json({ deleted: true, id: req.params.id })
  })

  // ── Cross-Platform Unified Threats ────────────────────────────────────
  app.get('/api/unified-threats', (_req, res) => {
    const store = getStore()
    res.json(store.unified_threats)
  })

  app.get('/api/unified-threats/:id', (req, res) => {
    const store = getStore()
    const threat = store.unified_threats.find((t) => t.id === req.params.id)
    if (!threat) return res.status(404).json({ detail: 'Unified threat not found.' })
    const observations = threat.observation_ids
      .map((oid) => store.scans.find((s) => s.id === oid))
      .filter(Boolean)
    res.json({ ...threat, observations })
  })

  app.patch('/api/unified-threats/:id', (req, res) => {
    const store = getStore()
    const threat = store.unified_threats.find((t) => t.id === req.params.id)
    if (!threat) return res.status(404).json({ detail: 'Unified threat not found.' })
    const nextStatus = req.body?.status
    if (['Active', 'Investigating', 'Contained', 'Resolved'].includes(nextStatus)) {
      threat.status = nextStatus
      threat.updated_at = new Date().toISOString()
      persistStore()
      const actor = getActorInfo(req)
      addAuditLog(actor.email, actor.role, 'unified_threat_status', threat.id, `Updated status to ${nextStatus}`)
    }
    res.json(threat)
  })

  app.get('/api/unified-threats-graph', (_req, res) => {
    res.json(buildUnifiedGraphOverlay())
  })

  // ── Official Integrations (Gmail, Outlook, Meta, VirusTotal, Wazuh) ───
  app.get('/api/integrations', (_req, res) => {
    res.json(getPublicIntegrations())
  })

  app.get('/api/integrations/:id/authorize', (req, res) => {
    const id = req.params.id as 'gmail' | 'outlook' | 'meta'
    if (!['gmail', 'outlook', 'meta'].includes(id)) {
      return res.status(400).json({ detail: 'OAuth flow is only supported for gmail, outlook, and meta.' })
    }
    const actor = getActorInfo(req)
    const result = buildOAuthAuthorizeUrl(id, actor.id)
    if (result.error) return res.status(400).json({ detail: result.error, awaiting_credentials: true })
    res.json({ authorize_url: result.url })
  })

  app.get('/api/integrations/:id/callback', async (req, res) => {
    const id = req.params.id as 'gmail' | 'outlook' | 'meta'
    const code = String(req.query.code || '')
    const state = String(req.query.state || '')
    const valid = consumeOAuthState(state, id)
    if (!valid || !code) {
      return res.redirect(`/connected-accounts?error=${encodeURIComponent('Invalid or expired OAuth state.')}`)
    }
    const exchanged = await exchangeOAuthCode(id, code, valid.ownerId)
    if (!exchanged.ok) {
      return res.redirect(`/connected-accounts?error=${encodeURIComponent(exchanged.error || 'OAuth failed')}`)
    }
    res.redirect(`/connected-accounts?connected=${encodeURIComponent(id)}`)
  })

  app.post('/api/integrations/:id/disconnect', async (req, res) => {
    const actor = getActorInfo(req)
    const rec = await disconnectIntegration(req.params.id, actor.email)
    if (!rec) return res.status(404).json({ detail: 'Integration not found.' })
    res.json({ ok: true, id: req.params.id, status: rec.status })
  })

  // ── Threat Intelligence (VirusTotal API v3 + Local Cross-Check) ───────
  app.post('/api/threat-intel/lookup', async (req, res) => {
    const schema = z.object({
      type: z.enum(['url', 'domain', 'ip', 'hash']),
      value: z.string().min(3).max(2048),
    })
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) return res.status(422).json({ detail: 'Provide valid indicator type and value.' })
    const store = getStore()
    const cleanVal = parsed.data.value.trim().toLowerCase()
    const vt = await lookupVirusTotal(parsed.data.type, cleanVal)

    const localScans = store.scans.filter((s) =>
      s.indicators.some((i) => i.normalized.includes(cleanVal) || cleanVal.includes(i.normalized)),
    )
    const localThreats = store.unified_threats.filter((t) =>
      t.shared_indicators.some((i) => i.normalized.includes(cleanVal) || cleanVal.includes(i.normalized)),
    )

    const actor = getActorInfo(req)
    addAuditLog(actor.email, actor.role, 'vt_lookup', parsed.data.type, `Looked up ${cleanVal.slice(0, 80)} (status=${vt.status})`)

    res.json({
      virustotal: vt,
      local_matches: {
        scans: localScans.length,
        unified_threats: localThreats.map((t) => ({ id: t.id, title: t.title, combined_risk: t.combined_risk, platforms: t.platforms })),
      },
    })
  })

  // ── Device & Endpoint Security (Wazuh) ────────────────────────────────
  app.get('/api/device/events', (_req, res) => {
    const store = getStore()
    const wazuh = store.integrations.find((i) => i.id === 'wazuh')
    res.json({
      connected: Boolean(wazuh?.connected),
      configured: Boolean(wazuh?.configured),
      status: wazuh?.status || 'awaiting_credentials',
      last_sync_at: wazuh?.last_sync_at || null,
      last_error: wazuh?.last_error || null,
      events: store.device_events,
    })
  })

  app.post('/api/device/sync', async (req, res) => {
    const actor = getActorInfo(req)
    const result = await syncWazuhEvents()
    addAuditLog(actor.email, actor.role, 'wazuh_sync', 'wazuh', result.message)
    res.json(result)
  })

  // ── Reports & Real Data Exports ───────────────────────────────────────
  app.get('/api/reports/export', (req, res) => {
    const store = getStore()
    const format = req.query.format === 'csv' ? 'csv' : 'json'
    const scope = String(req.query.scope || 'summary')

    let rows: any[] = []
    if (scope === 'alerts') rows = store.alerts
    else if (scope === 'scans') rows = store.scans
    else if (scope === 'unified_threats') rows = store.unified_threats
    else if (scope === 'audit_logs') rows = store.audit_logs
    else {
      return res.json({
        generated_at: new Date().toISOString(),
        totals: {
          alerts: store.alerts.length,
          entities: store.entities.length,
          connections: store.connections.length,
          scans: store.scans.length,
          unified_threats: store.unified_threats.length,
          device_events: store.device_events.length,
        },
        integrations: getPublicIntegrations(),
        unified_threats: store.unified_threats,
        recent_scans: store.scans.slice(0, 25),
      })
    }

    if (format === 'csv') {
      const headers = rows.length > 0 ? Object.keys(rows[0]).filter((k) => typeof rows[0][k] !== 'object') : []
      const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
      const csv = [
        headers.join(','),
        ...rows.map((r) => headers.map((h) => esc(r[h])).join(',')),
      ].join('\n')
      res.setHeader('Content-Type', 'text/csv; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="sentinel-ai-${scope}.csv"`)
      return res.send(csv)
    }

    res.setHeader('Content-Disposition', `attachment; filename="sentinel-ai-${scope}.json"`)
    res.json(rows)
  })

  // ── Settings, Retention & Audit Logs ──────────────────────────────────
  app.get('/api/settings', (_req, res) => {
    const store = getStore()
    res.json(store.settings)
  })

  app.patch('/api/settings', (req, res) => {
    const store = getStore()
    const schema = z.object({
      retention_days: z.number().int().min(7).max(730).optional(),
      correlation_min_confidence: z.number().int().min(50).max(95).optional(),
      notify_critical: z.boolean().optional(),
      notify_cross_platform: z.boolean().optional(),
      default_landing_view: z.string().max(64).optional(),
      display_density: z.enum(['comfortable', 'compact']).optional(),
      timezone: z.string().max(64).optional(),
    })
    const parsed = schema.safeParse(req.body)
    if (!parsed.success) return res.status(422).json({ detail: 'Invalid settings payload.' })
    store.settings = { ...store.settings, ...parsed.data }
    persistStore()
    const actor = getActorInfo(req)
    addAuditLog(actor.email, actor.role, 'settings_update', 'settings', 'Updated workspace preferences.')
    res.json(store.settings)
  })

  app.post('/api/settings/retention/prune', (req, res) => {
    const store = getStore()
    const cutoff = Date.now() - store.settings.retention_days * 86400000
    const beforeScans = store.scans.length
    store.scans = store.scans.filter((s) => new Date(s.created_at).getTime() >= cutoff)
    const pruned = beforeScans - store.scans.length
    persistStore()
    const actor = getActorInfo(req)
    addAuditLog(actor.email, actor.role, 'retention_prune', 'scans', `Pruned ${pruned} scan(s) older than ${store.settings.retention_days} days.`)
    res.json({ pruned, remaining_scans: store.scans.length, retention_days: store.settings.retention_days })
  })

  app.get('/api/audit-logs', (_req, res) => {
    res.json(getStore().audit_logs)
  })

  // Upload error handler
  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    if (err?.message?.includes('Only .eml') || err?.message?.includes('Only PNG') || err?.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ detail: err.message })
    }
    next(err)
  })

  // Serve Vite dev middleware in dev, or dist/ in production
  const isProd = process.env.NODE_ENV === 'production' && fs.existsSync(path.join(__dirname, 'dist'))
  if (isProd) {
    app.use(express.static(path.join(__dirname, 'dist')))
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'))
    })
  } else {
    const { createServer: createViteServer } = await import('vite')
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '0.0.0.0', port: PORT },
      appType: 'spa',
    })
    app.use(vite.middlewares)
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Sentinel AI] Server running on http://0.0.0.0:${PORT}`)
  })
}

startServer().catch((err) => {
  console.error('[Sentinel AI] Fatal startup error:', err)
  process.exit(1)
})
