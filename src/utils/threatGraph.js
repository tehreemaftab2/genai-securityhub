import { MarkerType } from '@xyflow/react'
import { isHighRisk } from './alerts.js'

/**
 * Threat graph construction & layout.
 *
 * Everything here is derived from the existing synthetic dataset
 * (`src/data/dummyAlerts.js`). No relationships are inferred by AI — each edge
 * is a direct encoding of `attacker_id`, `victim_id` and `channel`.
 *
 * Layout: four attacker groups arranged in a 2×2 grid. Within each cell the
 * flow reads left → right (attacker → alert card(s) → victim), so edges never
 * pass behind intermediate alert cards. Case A's three alerts stack beside
 * ATTACKER_X and fan back into VICTIM_001; the three unrelated cases stay in
 * their own cells and never connect.
 */

export const GRAPH_FILTERS = [
  { id: 'all', label: 'All Entities' },
  { id: 'attackers', label: 'Attackers' },
  { id: 'victims', label: 'Victims' },
  { id: 'alerts', label: 'Alerts' },
  { id: 'high', label: 'High Risk' },
]

const RISK_ORDER = { Critical: 0, High: 1, Medium: 2, Low: 3 }

/**
 * Upper bound on alert nodes drawn at once. The canvas stays responsive when
 * the demo dataset grows to ~1,000 alerts; the highest-risk, newest alerts are
 * rendered and the page reports how many were capped.
 */
export const MAX_GRAPH_ALERTS = 200

/**
 * Chooses which alerts are laid out on the canvas. When the dataset fits, the
 * original list is returned untouched. Otherwise the highest-risk alerts (then
 * newest) are kept so a capped view is still meaningful.
 */
export function selectGraphAlerts(
  alerts,
  limit = MAX_GRAPH_ALERTS,
  pinnedIds = [],
) {
  if (alerts.length <= limit) {
    return { alerts, total: alerts.length, truncated: false }
  }

  const pinned = new Set(pinnedIds)
  const selected = [...alerts]
    .sort(
      (a, b) =>
        (RISK_ORDER[a.risk_level] ?? 99) - (RISK_ORDER[b.risk_level] ?? 99) ||
        timestampValue(b.timestamp) - timestampValue(a.timestamp),
    )
    .slice(0, limit)

  // Deep links must be able to focus an alert that is older than the risk
  // cut-off. Swap pinned alerts into the slice while keeping the hard cap.
  const selectedIds = new Set(selected.map((alert) => alert.id))
  const missingPinned = alerts.filter(
    (alert) => pinned.has(alert.id) && !selectedIds.has(alert.id),
  )

  missingPinned.forEach((alert) => {
    for (let index = selected.length - 1; index >= 0; index -= 1) {
      if (!pinned.has(selected[index].id)) {
        selected[index] = alert
        break
      }
    }
  })

  return { alerts: selected, total: alerts.length, truncated: true }
}

function timestampValue(value) {
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? 0 : parsed
}

const NODE_SIZE = 124
const ALERT_WIDTH = 196
const ALERT_HEIGHT = 90
const ATTACKER_ALERT_GAP = 44
const ALERT_VICTIM_GAP = 44
const GROUP_GAP_X = 40
const GROUP_GAP_Y = 64
const ALERT_PITCH = 108
const GROUP_WIDTH =
  NODE_SIZE + ATTACKER_ALERT_GAP + ALERT_WIDTH + ALERT_VICTIM_GAP + NODE_SIZE
const COLUMNS = 2

const ARROW = {
  type: MarkerType.ArrowClosed,
  width: 16,
  height: 16,
  color: 'rgba(34, 211, 238, 0.65)',
}

export function getHighestRisk(levels) {
  if (!levels.length) return null
  return [...levels].sort(
    (a, b) => (RISK_ORDER[a] ?? 99) - (RISK_ORDER[b] ?? 99),
  )[0]
}

/**
 * Counts connected attack clusters across the full dataset without building
 * the (possibly capped) node/edge arrays. Attacker and victim identifiers are
 * namespaced so identical strings cannot merge accidentally.
 */
function countDatasetGroups(alerts) {
  const parent = new Map()

  const find = (id) => {
    if (!parent.has(id)) parent.set(id, id)
    let current = id
    while (parent.get(current) !== current) {
      parent.set(current, parent.get(parent.get(current)))
      current = parent.get(current)
    }
    return current
  }

  const union = (a, b) => {
    const rootA = find(a)
    const rootB = find(b)
    if (rootA !== rootB) parent.set(rootA, rootB)
  }

  alerts.forEach((alert) => {
    union(`attacker:${alert.attacker_id}`, `victim:${alert.victim_id}`)
  })

  return new Set([...parent.keys()].map((id) => find(id))).size
}

function groupAlertsByAttacker(alerts) {
  const groups = new Map()

  alerts.forEach((alert) => {
    if (!groups.has(alert.attacker_id)) {
      groups.set(alert.attacker_id, [])
    }
    groups.get(alert.attacker_id).push(alert)
  })

  // Oldest first so the sequence reads top-to-bottom within a group.
  groups.forEach((group) =>
    group.sort((a, b) => a.timestamp.localeCompare(b.timestamp)),
  )

  return groups
}

function blockHeight(alertCount) {
  return (alertCount - 1) * ALERT_PITCH + ALERT_HEIGHT
}

/**
 * Builds the full graph (nodes, edges, lookup maps and summary statistics).
 *
 * Pass `options.limit` to override how many alerts are laid out at once and
 * `options.connections` to derive relationships from the backend
 * `GET /api/connections` records instead of re-deriving them from alert fields.
 * `options.totals` supplies full-dataset counts (dashboard statistics) so the
 * page can report accurate totals while only rendering the capped slice.
 */
export function buildThreatGraph(allAlerts, options = {}) {
  const selection = selectGraphAlerts(
    allAlerts,
    options.limit,
    options.pinnedAlertIds,
  )
  const alerts = selection.alerts
  const groups = groupAlertsByAttacker(alerts)
  const entries = [...groups.entries()]

  // Row heights follow the tallest cell in each row (Case A has 3 alerts).
  const rowHeights = []
  entries.forEach(([, list], index) => {
    const row = Math.floor(index / COLUMNS)
    rowHeights[row] = Math.max(rowHeights[row] ?? 0, blockHeight(list.length))
  })

  const rowTops = []
  rowHeights.forEach((height, row) => {
    rowTops[row] = (rowTops[row - 1] ?? 0) + (rowHeights[row - 1] ?? 0) +
      (row > 0 ? GROUP_GAP_Y : 0)
  })

  const nodes = []
  const edges = []
  const nodeById = new Map()
  const edgeById = new Map()
  const alertById = new Map(alerts.map((alert) => [alert.id, alert]))

  let maxBottom = 0

  entries.forEach(([attackerId, groupAlerts], index) => {
    const column = index % COLUMNS
    const row = Math.floor(index / COLUMNS)

    const groupLeft = column * (GROUP_WIDTH + GROUP_GAP_X)
    const attackerLeft = groupLeft
    const alertLeft = groupLeft + NODE_SIZE + ATTACKER_ALERT_GAP
    const victimLeft = alertLeft + ALERT_WIDTH + ALERT_VICTIM_GAP

    const height = blockHeight(groupAlerts.length)
    const blockTop = rowTops[row] + (rowHeights[row] - height) / 2
    const centerY = blockTop + height / 2

    const attackerTop = centerY - NODE_SIZE / 2
    const alertTops = groupAlerts.map(
      (_, alertIndex) => blockTop + alertIndex * ALERT_PITCH,
    )

    const victimIds = [...new Set(groupAlerts.map((a) => a.victim_id))]
    // A victim can be targeted by several attackers, so only place a node the
    // first time it is seen. Later groups reuse the existing node instead of
    // pushing a duplicate with the same ID, which would corrupt the canvas and
    // the lookup maps.
    const newVictimIds = victimIds.filter((id) => !nodeById.has(id))
    const channels = [...new Set(groupAlerts.map((a) => a.channel))]
    const attackerRisk = getHighestRisk(groupAlerts.map((a) => a.risk_level))

    const attackerNode = {
      id: attackerId,
      type: 'attacker',
      position: { x: attackerLeft, y: attackerTop },
      data: {
        kind: 'attacker',
        id: attackerId,
        alertIds: groupAlerts.map((a) => a.id),
        alertCount: groupAlerts.length,
        channels,
        victimIds,
        highestRisk: attackerRisk,
      },
    }
    nodes.push(attackerNode)
    nodeById.set(attackerNode.id, attackerNode)
    maxBottom = Math.max(maxBottom, attackerTop + NODE_SIZE)

    groupAlerts.forEach((alert, alertIndex) => {
      const alertNode = {
        id: `alert:${alert.id}`,
        type: 'alert',
        position: { x: alertLeft, y: alertTops[alertIndex] },
        data: { kind: 'alert', id: alert.id, alert },
      }
      nodes.push(alertNode)
      nodeById.set(alertNode.id, alertNode)
      maxBottom = Math.max(maxBottom, alertTops[alertIndex] + ALERT_HEIGHT)

      const attackEdge = {
        id: `attack:${attackerId}:${alert.id}`,
        source: attackerId,
        target: alertNode.id,
        type: 'relationship',
        markerEnd: ARROW,
        data: {
          kind: 'attacker-alert',
          label: alert.channel,
          channel: alert.channel,
          alertId: alert.id,
          sourceLabel: attackerId,
          targetLabel: alert.id,
          description: `${attackerId} delivered ${alert.id} through the ${alert.channel} channel.`,
        },
      }
      edges.push(attackEdge)
      edgeById.set(attackEdge.id, attackEdge)
    })

    victimIds.forEach((victimId) => {
      const victimAlerts = groupAlerts.filter((a) => a.victim_id === victimId)
      const existingNode = nodeById.get(victimId)

      if (existingNode) {
        // Merge this group's relationships into the single shared victim node.
        const mergedAlertIds = [
          ...new Set([
            ...existingNode.data.alertIds,
            ...victimAlerts.map((alert) => alert.id),
          ]),
        ]
        const mergedAttackerIds = [
          ...new Set([...existingNode.data.attackerIds, attackerId]),
        ]
        const mergedHighestRisk = getHighestRisk(
          [
            existingNode.data.highestRisk,
            ...victimAlerts.map((alert) => alert.risk_level),
          ].filter(Boolean),
        )

        existingNode.data = {
          ...existingNode.data,
          alertIds: mergedAlertIds,
          alertCount: mergedAlertIds.length,
          attackerIds: mergedAttackerIds,
          highestRisk: mergedHighestRisk,
        }
      } else {
        const newVictimIndex = newVictimIds.indexOf(victimId)
        const victimTop =
          centerY -
          NODE_SIZE / 2 +
          newVictimIndex * (NODE_SIZE + 36)

        const victimNode = {
          id: victimId,
          type: 'victim',
          position: { x: victimLeft, y: victimTop },
          data: {
            kind: 'victim',
            id: victimId,
            alertIds: victimAlerts.map((a) => a.id),
            alertCount: victimAlerts.length,
            attackerIds: [attackerId],
            highestRisk: getHighestRisk(
              victimAlerts.map((a) => a.risk_level),
            ),
          },
        }
        nodes.push(victimNode)
        nodeById.set(victimNode.id, victimNode)
        maxBottom = Math.max(maxBottom, victimTop + NODE_SIZE)
      }

      victimAlerts.forEach((alert) => {
        const impactEdge = {
          id: `impact:${alert.id}:${victimId}`,
          source: `alert:${alert.id}`,
          target: victimId,
          type: 'relationship',
          markerEnd: ARROW,
          data: {
            kind: 'alert-victim',
            label: 'Targets',
            channel: alert.channel,
            alertId: alert.id,
            sourceLabel: alert.id,
            targetLabel: victimId,
            description: `${alert.id} targets ${victimId} via the ${alert.channel} channel.`,
          },
        }
        edges.push(impactEdge)
        edgeById.set(impactEdge.id, impactEdge)
      })
    })
  })

  // When the backend connection records are available they are the source of
  // truth for relationships. Only edges whose alert node is actually rendered
  // are kept, which prevents dangling or duplicate edges.
  if (Array.isArray(options.connections)) {
    const connectionEdges = []
    const connectionEdgeById = new Map()

    options.connections.forEach((connection) => {
      const alert = alertById.get(connection.alert_id)
      if (!alert) return

      const isAttackerEdge =
        connection.relationship_type === 'attacker_to_alert'
      const source = isAttackerEdge
        ? connection.source_entity_id
        : `alert:${connection.alert_id}`
      const target = isAttackerEdge
        ? `alert:${connection.alert_id}`
        : connection.target_entity_id

      if (!nodeById.has(source) || !nodeById.has(target)) return

      const id = isAttackerEdge
        ? `attack:${connection.source_entity_id}:${connection.alert_id}`
        : `impact:${connection.alert_id}:${connection.target_entity_id}`

      if (connectionEdgeById.has(id)) return

      const edge = {
        id,
        source,
        target,
        type: 'relationship',
        markerEnd: ARROW,
        data: isAttackerEdge
          ? {
              kind: 'attacker-alert',
              label: alert.channel,
              channel: alert.channel,
              alertId: alert.alert_id,
              sourceLabel: connection.source_entity_id,
              targetLabel: alert.alert_id,
              description:
                connection.description ||
                `${connection.source_entity_id} is associated with alert ${alert.alert_id} through the ${alert.channel} channel.`,
            }
          : {
              kind: 'alert-victim',
              label: 'Targets',
              channel: alert.channel,
              alertId: alert.alert_id,
              sourceLabel: alert.alert_id,
              targetLabel: connection.target_entity_id,
              description:
                connection.description ||
                `Alert ${alert.alert_id} affects ${connection.target_entity_id} through the ${alert.channel} channel.`,
            },
      }

      connectionEdges.push(edge)
      connectionEdgeById.set(id, edge)
    })

    edges.length = 0
    edgeById.clear()
    connectionEdges.forEach((edge) => {
      edges.push(edge)
      edgeById.set(edge.id, edge)
    })
  }

  const renderedAttackers = new Set(
    alerts.map((alert) => alert.attacker_id),
  ).size
  const renderedVictims = new Set(alerts.map((alert) => alert.victim_id)).size
  const renderedHighRisk = alerts.filter(isHighRisk).length
  const totals = options.totals ?? {}
  const totalAlerts = totals.alerts ?? allAlerts.length

  const stats = {
    // Full-dataset totals when supplied by the dashboard statistics endpoint.
    attackers: totals.attackers ?? renderedAttackers,
    victims: totals.victims ?? renderedVictims,
    alerts: totalAlerts,
    highRiskAlerts: totals.highRiskAlerts ?? renderedHighRisk,
    groups: countDatasetGroups(alerts),
    // Rendered-slice counts used by the filter chips.
    renderedAttackers,
    renderedVictims,
    renderedHighRisk,
    renderedAlerts: alerts.length,
    totalAlerts,
    truncated: totalAlerts > alerts.length,
    limit: options.limit ?? MAX_GRAPH_ALERTS,
  }

  return {
    nodes,
    edges,
    nodeById,
    edgeById,
    alertById,
    stats,
    bounds: {
      width: COLUMNS * GROUP_WIDTH + (COLUMNS - 1) * GROUP_GAP_X,
      height: maxBottom,
    },
  }
}

/**
 * Returns the subset of nodes/edges for the active filter. Edges are always
 * kept only when both endpoints survive, so no dangling relationships appear.
 * The High Risk view keeps each high-risk alert plus its linked attacker and
 * victim so the visible relationships stay meaningful.
 */
export function filterThreatGraph(graph, filter) {
  let keep

  if (filter === 'attackers') {
    keep = new Set(
      graph.nodes.filter((node) => node.type === 'attacker').map((n) => n.id),
    )
  } else if (filter === 'victims') {
    keep = new Set(
      graph.nodes.filter((node) => node.type === 'victim').map((n) => n.id),
    )
  } else if (filter === 'alerts') {
    keep = new Set(
      graph.nodes.filter((node) => node.type === 'alert').map((n) => n.id),
    )
  } else if (filter === 'high') {
    keep = new Set(
      graph.nodes
        .filter(
          (node) => node.type === 'alert' && isHighRisk(node.data.alert),
        )
        .map((node) => node.id),
    )

    graph.edges.forEach((edge) => {
      if (keep.has(edge.source)) keep.add(edge.target)
      if (keep.has(edge.target)) keep.add(edge.source)
    })
  } else {
    keep = new Set(graph.nodes.map((node) => node.id))
  }

  return {
    nodes: graph.nodes
      .filter((node) => keep.has(node.id))
      .map((node) => ({ ...node })),
    edges: graph.edges
      .filter((edge) => keep.has(edge.source) && keep.has(edge.target))
      .map((edge) => ({ ...edge })),
  }
}

export const GRAPH_DIMENSIONS = {
  node: NODE_SIZE,
  alertWidth: ALERT_WIDTH,
  alertHeight: ALERT_HEIGHT,
  groupWidth: GROUP_WIDTH,
}
