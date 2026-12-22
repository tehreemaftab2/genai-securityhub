import Badge from './Badge.jsx'

const RISK_VARIANTS = {
  Critical: 'critical',
  High: 'orange',
  Medium: 'warning',
  Low: 'success',
}

/**
 * Maps alert risk levels onto the shared badge palette:
 * Critical = red, High = orange, Medium = yellow, Low = green.
 */
export default function RiskBadge({ level, className }) {
  return (
    <Badge
      variant={RISK_VARIANTS[level] ?? 'neutral'}
      dot
      className={className}
    >
      {level}
    </Badge>
  )
}
