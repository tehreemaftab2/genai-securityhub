import Badge from './Badge.jsx'

/**
 * Shared status pill covering the dataset statuses plus simulated remediation
 * outcomes. Keeping the mapping central prevents dashboard, graph and
 * investigation views from drifting apart.
 */
const STATUS_VARIANTS = {
  Open: 'info',
  Investigating: 'warning',
  Resolved: 'success',
  'Auto-Resolved': 'success',
  'Blocked (Simulated)': 'success',
  'In Review': 'warning',
}

export function getStatusVariant(status) {
  return STATUS_VARIANTS[status] ?? 'neutral'
}

export default function AlertStatusBadge({ status, dot = false, className }) {
  return (
    <Badge
      variant={getStatusVariant(status)}
      dot={dot}
      className={className}
    >
      {status}
    </Badge>
  )
}
