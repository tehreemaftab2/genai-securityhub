/**
 * Alert helpers shared by dashboard views.
 *
 * "High risk" deliberately groups Critical and High severity so the dashboard
 * filter and summary card stay aligned.
 */
export const HIGH_RISK_LEVELS = ['Critical', 'High']

/**
 * Dataset statuses plus Part 4 simulated outcomes that close an alert.
 */
export const RESOLVED_STATUSES = [
  'Resolved',
  'Auto-Resolved',
  'Blocked (Simulated)',
]

export function isHighRisk(alert) {
  return HIGH_RISK_LEVELS.includes(alert.risk_level)
}

export function isResolvedStatus(status) {
  return RESOLVED_STATUSES.includes(status)
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: '2-digit',
  year: 'numeric',
  timeZone: 'UTC',
})

const timeFormatter = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'UTC',
})

/**
 * Formats an ISO timestamp into explicit UTC display parts. Malformed values
 * fall back to a readable placeholder instead of throwing a RangeError from
 * `Intl.DateTimeFormat`.
 */
export function formatAlertTimestamp(timestamp) {
  const value = new Date(timestamp)

  if (Number.isNaN(value.getTime())) {
    return { date: 'Unknown date', time: '—' }
  }

  return {
    date: dateFormatter.format(value),
    time: `${timeFormatter.format(value)} UTC`,
  }
}

/**
 * Derives every dashboard statistic from the supplied alerts.
 */
export function getAlertStats(alerts) {
  const total = alerts.length
  const resolved = alerts.filter((alert) =>
    isResolvedStatus(alert.status),
  ).length

  return {
    total,
    attackers: new Set(alerts.map((alert) => alert.attacker_id)).size,
    highRisk: alerts.filter(isHighRisk).length,
    medium: alerts.filter((alert) => alert.risk_level === 'Medium').length,
    low: alerts.filter((alert) => alert.risk_level === 'Low').length,
    resolved,
    unresolvedHighRisk: alerts.filter(
      (alert) => isHighRisk(alert) && !isResolvedStatus(alert.status),
    ).length,
    resolvedPercent: total === 0 ? 0 : Math.round((resolved / total) * 100),
  }
}

/**
 * Stable numeric timestamp comparison. Comparing parsed timestamps (instead of
 * ISO strings) stays correct even if two records carry different UTC offsets.
 * Malformed timestamps sort to the end instead of producing a NaN comparator.
 */
function timestampValue(value) {
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? 0 : parsed
}

export function compareAlertsByTimestampDesc(a, b) {
  return timestampValue(b.timestamp) - timestampValue(a.timestamp)
}

export function compareAlertsByTimestampAsc(a, b) {
  return timestampValue(a.timestamp) - timestampValue(b.timestamp)
}

/**
 * Applies the active risk/status filter and free-text search, then orders the
 * result newest first. Search covers ID, attacker, victim, channel, source and
 * description so it matches the backend `search` behaviour.
 */
export function filterAlerts(alerts, filter = 'all', query = '') {
  const term = query.trim().toLowerCase()

  return [...alerts]
    .filter((alert) => {
      switch (filter) {
        case 'high':
          return isHighRisk(alert)
        case 'medium':
          return alert.risk_level === 'Medium'
        case 'low':
          return alert.risk_level === 'Low'
        case 'resolved':
          return isResolvedStatus(alert.status)
        default:
          return true
      }
    })
    .filter((alert) => {
      if (!term) return true

      return [
        alert.id,
        alert.attacker_id,
        alert.victim_id,
        alert.channel,
        alert.source,
        alert.title,
        alert.summary,
      ].some((value) => String(value ?? '').toLowerCase().includes(term))
    })
    .sort(compareAlertsByTimestampDesc)
}

/**
 * Splits an already-filtered list into one page. Used by the alert queue so a
 * ~1,000-alert dataset keeps the DOM small without changing the page contract.
 */
export function paginateAlerts(alerts, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(alerts.length / pageSize))
  const safePage = Math.min(Math.max(1, page), totalPages)
  const start = (safePage - 1) * pageSize

  return {
    items: alerts.slice(start, start + pageSize),
    page: safePage,
    totalPages,
    total: alerts.length,
  }
}
