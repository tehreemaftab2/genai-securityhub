import { generateId } from './crypto.js'
import { summarizeUnifiedThreat } from './gemini.js'
import {
  getStore,
  persistStore,
  type ScanObservation,
  type UnifiedThreat,
} from './store.js'

const INDICATOR_MATCH_WEIGHT: Record<string, number> = {
  sha256: 98,
  sha1: 96,
  md5: 90,
  url: 95,
  domain: 78,
  ip: 72,
  email: 74,
  phone: 70,
  handle: 68,
}

const IGNORED_GENERIC_DOMAINS = new Set([
  'gmail.com',
  'outlook.com',
  'yahoo.com',
  'hotmail.com',
  'google.com',
  'microsoft.com',
  'apple.com',
  'facebook.com',
  'instagram.com',
  'whatsapp.com',
  'meta.com',
  'youtube.com',
])

function isCorrelatable(ind: { type: string; normalized: string; suspicious?: boolean }): boolean {
  if (!ind.normalized || ind.normalized.length < 4) return false
  if (ind.type === 'domain' && IGNORED_GENERIC_DOMAINS.has(ind.normalized) && !ind.suspicious) {
    return false
  }
  if (ind.type === 'ip' && (ind.normalized.startsWith('127.') || ind.normalized.startsWith('10.') || ind.normalized.startsWith('192.168.'))) {
    return false
  }
  return Boolean(INDICATOR_MATCH_WEIGHT[ind.type])
}

function highestRisk(levels: string[]): 'Critical' | 'High' | 'Medium' | 'Low' {
  if (levels.includes('Critical')) return 'Critical'
  if (levels.includes('High')) return 'High'
  if (levels.includes('Medium')) return 'Medium'
  return 'Low'
}

export async function correlateObservation(obs: ScanObservation): Promise<{
  unifiedThreat: UnifiedThreat | null
  created: boolean
  matchedIndicators: string[]
}> {
  const store = getStore()
  const correlatable = obs.indicators.filter(isCorrelatable)
  if (correlatable.length === 0) {
    return { unifiedThreat: null, created: false, matchedIndicators: [] }
  }

  const obsKeySet = new Set(correlatable.map((i) => `${i.type}:${i.normalized}`))

  // 1. Check existing unified threats first (prevents duplicate incidents!)
  let bestThreat: UnifiedThreat | null = null
  let bestScore = 0
  let bestKeys: string[] = []

  for (const threat of store.unified_threats) {
    const threatKeys = new Set(threat.shared_indicators.map((i) => `${i.type}:${i.normalized}`))
    // Also check indicators of all observations already inside this threat
    for (const oid of threat.observation_ids) {
      const prior = store.scans.find((s) => s.id === oid)
      if (!prior) continue
      for (const ind of prior.indicators.filter(isCorrelatable)) {
        threatKeys.add(`${ind.type}:${ind.normalized}`)
      }
    }

    const overlaps: string[] = []
    let matchWeight = 0
    for (const key of obsKeySet) {
      if (threatKeys.has(key)) {
        overlaps.push(key)
        const type = key.split(':')[0]
        matchWeight = Math.max(matchWeight, INDICATOR_MATCH_WEIGHT[type] || 60)
      }
    }

    if (overlaps.length > 0) {
      const bonus = Math.min(12, (overlaps.length - 1) * 6)
      const total = Math.min(99, matchWeight + bonus)
      if (total > bestScore) {
        bestScore = total
        bestThreat = threat
        bestKeys = overlaps
      }
    }
  }

  if (bestThreat && bestScore >= store.settings.correlation_min_confidence) {
    if (!bestThreat.observation_ids.includes(obs.id)) {
      bestThreat.observation_ids.push(obs.id)
    }
    if (!bestThreat.platforms.includes(obs.platform)) {
      bestThreat.platforms.push(obs.platform)
    }

    // Recompute shared indicators across all linked observations
    const indMap = new Map<string, { type: string; value: string; normalized: string; count: number; platforms: Set<string> }>()
    for (const oid of bestThreat.observation_ids) {
      const item = store.scans.find((s) => s.id === oid)
      if (!item) continue
      for (const ind of item.indicators.filter(isCorrelatable)) {
        const k = `${ind.type}:${ind.normalized}`
        const existing = indMap.get(k) || {
          type: ind.type,
          value: ind.value,
          normalized: ind.normalized,
          count: 0,
          platforms: new Set<string>(),
        }
        existing.count += 1
        existing.platforms.add(item.platform)
        indMap.set(k, existing)
      }
    }

    bestThreat.shared_indicators = [...indMap.values()]
      .filter((x) => x.count >= 2 || x.platforms.size >= 2)
      .sort((a, b) => b.platforms.size - a.platforms.size || b.count - a.count)
      .map((x) => ({
        type: x.type,
        value: x.value,
        normalized: x.normalized,
        occurrences: x.count,
        platforms: [...x.platforms],
      }))

    const memberObs = bestThreat.observation_ids
      .map((id) => store.scans.find((s) => s.id === id))
      .filter(Boolean) as ScanObservation[]

    const crossPlatformBoost = Math.min(20, (bestThreat.platforms.length - 1) * 10)
    bestThreat.risk_score = Math.min(
      99,
      Math.max(...memberObs.map((m) => m.risk_score), obs.risk_score) + crossPlatformBoost,
    )
    bestThreat.combined_risk =
      bestThreat.risk_score >= 75
        ? 'Critical'
        : bestThreat.risk_score >= 50
          ? 'High'
          : highestRisk(memberObs.map((m) => m.risk_level))
    bestThreat.confidence = Math.max(bestThreat.confidence, bestScore)
    bestThreat.timeline = memberObs
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((m) => ({
        observation_id: m.id,
        platform: m.platform,
        source_type: m.source_type,
        title: m.title,
        timestamp: m.created_at,
        risk_level: m.risk_level,
        risk_score: m.risk_score,
        sender: m.sender,
      }))
    bestThreat.first_seen = bestThreat.timeline[0]?.timestamp || bestThreat.first_seen
    bestThreat.last_seen = bestThreat.timeline[bestThreat.timeline.length - 1]?.timestamp || obs.created_at
    bestThreat.evidence_reasons = bestThreat.shared_indicators.map(
      (i) =>
        `Matching ${i.type.toUpperCase()} "${i.value}" observed ${i.occurrences} times across ${i.platforms.join(', ')}.`,
    )
    bestThreat.summary = `${bestThreat.observation_ids.length} related observations across ${bestThreat.platforms.join(', ')} linked by ${bestThreat.shared_indicators.length} exact normalized indicator(s).`
    bestThreat.ai_explanation = await summarizeUnifiedThreat(bestThreat)
    bestThreat.updated_at = new Date().toISOString()

    obs.unified_threat_id = bestThreat.id
    persistStore()
    return { unifiedThreat: bestThreat, created: false, matchedIndicators: bestKeys }
  }

  // 2. Otherwise check all prior unlinked scans for exact indicator overlap
  const matchingPeers: Array<{ scan: ScanObservation; overlaps: string[]; score: number }> = []
  for (const peer of store.scans) {
    if (peer.id === obs.id) continue
    const peerKeys = new Set(peer.indicators.filter(isCorrelatable).map((i) => `${i.type}:${i.normalized}`))
    const overlaps: string[] = []
    let matchWeight = 0
    for (const key of obsKeySet) {
      if (peerKeys.has(key)) {
        overlaps.push(key)
        const type = key.split(':')[0]
        matchWeight = Math.max(matchWeight, INDICATOR_MATCH_WEIGHT[type] || 60)
      }
    }
    if (overlaps.length > 0) {
      const score = Math.min(99, matchWeight + Math.min(12, (overlaps.length - 1) * 6))
      if (score >= store.settings.correlation_min_confidence) {
        matchingPeers.push({ scan: peer, overlaps, score })
      }
    }
  }

  if (matchingPeers.length === 0) {
    return { unifiedThreat: null, created: false, matchedIndicators: [] }
  }

  const allMembers = [obs, ...matchingPeers.map((m) => m.scan)]
  const platforms = [...new Set(allMembers.map((m) => m.platform))]
  const indMap = new Map<string, { type: string; value: string; normalized: string; count: number; platforms: Set<string> }>()
  for (const item of allMembers) {
    for (const ind of item.indicators.filter(isCorrelatable)) {
      const k = `${ind.type}:${ind.normalized}`
      const existing = indMap.get(k) || {
        type: ind.type,
        value: ind.value,
        normalized: ind.normalized,
        count: 0,
        platforms: new Set<string>(),
      }
      existing.count += 1
      existing.platforms.add(item.platform)
      indMap.set(k, existing)
    }
  }

  const shared = [...indMap.values()]
    .filter((x) => x.count >= 2 || x.platforms.size >= 2)
    .sort((a, b) => b.platforms.size - a.platforms.size || b.count - a.count)
    .map((x) => ({
      type: x.type,
      value: x.value,
      normalized: x.normalized,
      occurrences: x.count,
      platforms: [...x.platforms],
    }))

  const primaryInd = shared[0]
  const timeline = allMembers
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
    .map((m) => ({
      observation_id: m.id,
      platform: m.platform,
      source_type: m.source_type,
      title: m.title,
      timestamp: m.created_at,
      risk_level: m.risk_level,
      risk_score: m.risk_score,
      sender: m.sender,
    }))

  const crossPlatformBoost = Math.min(20, (platforms.length - 1) * 10)
  const riskScore = Math.min(99, Math.max(...allMembers.map((m) => m.risk_score)) + crossPlatformBoost)
  const combinedRisk: 'Critical' | 'High' | 'Medium' | 'Low' =
    riskScore >= 75 ? 'Critical' : riskScore >= 50 ? 'High' : highestRisk(allMembers.map((m) => m.risk_level))

  const now = new Date().toISOString()
  const threat: UnifiedThreat = {
    id: generateId('UTH'),
    title: primaryInd
      ? `Unified Threat: ${primaryInd.value} (${primaryInd.type.toUpperCase()})`
      : `Unified Threat across ${platforms.join(', ')}`,
    summary: `${allMembers.length} related observations across ${platforms.join(', ')} linked by ${shared.length} exact normalized indicator(s).`,
    combined_risk: combinedRisk,
    risk_score: riskScore,
    confidence: Math.max(...matchingPeers.map((m) => m.score)),
    status: 'Active',
    platforms,
    observation_ids: allMembers.map((m) => m.id),
    shared_indicators: shared,
    evidence_reasons: shared.map(
      (i) =>
        `Matching ${i.type.toUpperCase()} "${i.value}" observed ${i.occurrences} times across ${i.platforms.join(', ')}.`,
    ),
    ai_explanation: '',
    timeline,
    first_seen: timeline[0].timestamp,
    last_seen: timeline[timeline.length - 1].timestamp,
    created_at: now,
    updated_at: now,
  }
  threat.ai_explanation = await summarizeUnifiedThreat(threat)

  store.unified_threats.unshift(threat)
  for (const m of allMembers) {
    m.unified_threat_id = threat.id
  }
  persistStore()
  return {
    unifiedThreat: threat,
    created: true,
    matchedIndicators: shared.map((i) => `${i.type}:${i.normalized}`),
  }
}

export function buildUnifiedGraphOverlay() {
  const store = getStore()
  const nodes: Array<{ id: string; type: string; data: Record<string, any> }> = []
  const edges: Array<{ id: string; source: string; target: string; label: string; type: string }> = []

  for (const threat of store.unified_threats.slice(0, 25)) {
    nodes.push({
      id: `uth:${threat.id}`,
      type: 'unified_threat',
      data: {
        label: threat.title,
        threatId: threat.id,
        risk: threat.combined_risk,
        score: threat.risk_score,
        platforms: threat.platforms,
        observations: threat.observation_ids.length,
        confidence: threat.confidence,
      },
    })

    for (const platform of threat.platforms) {
      const pid = `platform:${platform.toLowerCase()}`
      if (!nodes.some((n) => n.id === pid)) {
        nodes.push({
          id: pid,
          type: 'platform',
          data: { label: platform, platform },
        })
      }
      edges.push({
        id: `edge:${pid}:${threat.id}`,
        source: pid,
        target: `uth:${threat.id}`,
        label: 'observed on',
        type: 'platform_to_threat',
      })
    }

    for (const ind of threat.shared_indicators.slice(0, 4)) {
      const iid = `ioc:${ind.type}:${ind.normalized}`
      if (!nodes.some((n) => n.id === iid)) {
        nodes.push({
          id: iid,
          type: 'indicator',
          data: { label: ind.value, iocType: ind.type, occurrences: ind.occurrences },
        })
      }
      edges.push({
        id: `edge:${threat.id}:${iid}`,
        source: `uth:${threat.id}`,
        target: iid,
        label: `shared ${ind.type}`,
        type: 'threat_to_ioc',
      })
    }
  }

  return { nodes, edges }
}
