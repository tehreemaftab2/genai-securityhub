import { formatAlertTimestamp } from './alerts.js'

/**
 * Derived investigation-case helpers.
 *
 * A case is the set of alerts that share BOTH the same attacker_id and
 * victim_id. This keeps the three ATTACKER_X events together while ensuring
 * ALT-1004, ALT-1005 and ALT-1006 are never presented as connected to one
 * another. No alert records are duplicated here — everything is derived from
 * the existing dummyAlerts dataset.
 */

const RISK_ORDER = { Critical: 4, High: 3, Medium: 2, Low: 1 }

const STAGE_TITLES = {
  Email: 'Phishing email',
  WhatsApp: 'WhatsApp OTP request',
  Identity: 'Suspicious identity/login activity',
  Network: 'Suspicious network activity',
  Cloud: 'Suspicious cloud access',
  Endpoint: 'Endpoint compromise attempt',
}

export function getHighestRiskLevel(levels) {
  return levels.reduce((highest, level) => {
    if (!highest) return level
    return (RISK_ORDER[level] ?? 0) > (RISK_ORDER[highest] ?? 0)
      ? level
      : highest
  }, null)
}

export function getStageTitle(alert) {
  return STAGE_TITLES[alert?.channel] ?? alert?.title ?? 'Security event'
}

/** Chronological alerts belonging to the same synthetic case. */
export function getCaseAlerts(alert, alerts) {
  if (!alert) return []

  return alerts
    .filter(
      (candidate) =>
        candidate.attacker_id === alert.attacker_id &&
        candidate.victim_id === alert.victim_id,
    )
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
}

/** All case alerts except the one currently under investigation. */
export function getRelatedAlerts(alert, alerts) {
  return getCaseAlerts(alert, alerts).filter((item) => item.id !== alert.id)
}

export function getCaseStats(alert, alerts) {
  const caseAlerts = getCaseAlerts(alert, alerts)
  const first = caseAlerts[0]
  const last = caseAlerts[caseAlerts.length - 1]
  const durationMinutes =
    first && last
      ? Math.max(
          0,
          Math.round(
            (new Date(last.timestamp).getTime() -
              new Date(first.timestamp).getTime()) /
              60000,
          ),
        )
      : 0

  return {
    alerts: caseAlerts,
    count: caseAlerts.length,
    relatedCount: Math.max(0, caseAlerts.length - 1),
    highestRisk: getHighestRiskLevel(
      caseAlerts.map((item) => item.risk_level),
    ),
    channels: [...new Set(caseAlerts.map((item) => item.channel))],
    sources: [...new Set(caseAlerts.map((item) => item.source))],
    firstSeen: first?.timestamp ?? null,
    lastSeen: last?.timestamp ?? null,
    durationMinutes,
  }
}

/** Ordered, demo-only narrative steps for the investigation summary. */
export function getSequenceSteps(alert, alerts) {
  return getCaseAlerts(alert, alerts).map((item, index) => ({
    number: index + 1,
    alertId: item.id,
    stage: getStageTitle(item),
    title: item.title,
    channel: item.channel,
    timestamp: item.timestamp,
    risk: item.risk_level,
  }))
}

export function getInvestigationNarrative(alert, alerts) {
  const caseAlerts = getCaseAlerts(alert, alerts)

  if (caseAlerts.length <= 1) {
    return `${alert.attacker_id} is associated with ${alert.id}, a single ${alert.channel.toLowerCase()} event targeting ${alert.victim_id}. No other synthetic alert shares this attacker and victim pair, so this case has no correlated events.`
  }

  const stages = caseAlerts.map((item) => getStageTitle(item)).join(' → ')

  return `${alert.attacker_id} targeted ${alert.victim_id} through a linked ${caseAlerts.length}-alert sequence: ${stages}. The detections escalate across ${caseAlerts.length} channels during a ${getCaseStats(alert, alerts).durationMinutes}-minute window.`
}

/**
 * Relationship rationale derived from fields that already exist in the
 * dataset. These are configured demonstration explanations, not model output.
 */
export function getRelationshipReasons(alert, alerts) {
  const caseAlerts = getCaseAlerts(alert, alerts)

  if (caseAlerts.length <= 1) {
    return [
      {
        label: 'No shared correlation',
        detail: `No other alert shares both attacker ${alert.attacker_id} and victim ${alert.victim_id}.`,
      },
      {
        label: 'Single-event case',
        detail: `${alert.id} is retained as its own isolated investigation record.`,
      },
    ]
  }

  const stats = getCaseStats(alert, alerts)
  const { date } = formatAlertTimestamp(stats.firstSeen)

  return [
    {
      label: 'Shared attacker identifier',
      detail: `All ${stats.count} alerts record the same attacker field: ${alert.attacker_id}.`,
    },
    {
      label: 'Shared victim identifier',
      detail: `All ${stats.count} alerts target the same victim field: ${alert.victim_id}.`,
    },
    {
      label: 'Sequential timing',
      detail: `The events are ${stats.durationMinutes} minutes apart on ${date} (UTC), reading as a single escalation rather than isolated noise.`,
    },
    {
      label: 'Channel progression',
      detail: `The actor moves through ${stats.channels.join(' → ')}, consistent with contact, credential capture and account access stages.`,
    },
    {
      label: 'Source trail',
      detail: `Independent synthetic telemetry sources reported the sequence: ${stats.sources.join(' → ')}.`,
    },
  ]
}

export function getSimulatedConfidence(alert) {
  return Number.isFinite(alert?.confidence) ? alert.confidence : null
}
