import { BaseEdge, EdgeLabelRenderer, getBezierPath } from '@xyflow/react'
import { cn } from '../../utils/cn.js'

/**
 * Cyan relationship line with a compact label chip (channel or "Targets").
 * Selected edges brighten and thicken; impact edges stay more subdued so the
 * attacker → alert flow remains the visual focus.
 */
export default function RelationshipEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  markerEnd,
  data,
  selected,
}) {
  const [path, labelX, labelY] = getBezierPath({
    sourceX,
    sourceY,
    sourcePosition,
    targetX,
    targetY,
    targetPosition,
  })

  const isImpact = data?.kind === 'alert-victim'

  const stroke = selected
    ? '#7dd3fc'
    : isImpact
      ? 'rgba(34, 211, 238, 0.3)'
      : 'rgba(34, 211, 238, 0.5)'

  return (
    <>
      <BaseEdge
        id={id}
        path={path}
        markerEnd={markerEnd}
        interactionWidth={26}
        style={{
          stroke,
          strokeWidth: selected ? 2.4 : 1.4,
          strokeDasharray: isImpact ? '4 4' : undefined,
          transition: 'stroke 150ms ease, stroke-width 150ms ease',
        }}
      />

      {data?.label ? (
        <EdgeLabelRenderer>
          <div
            style={{
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'none',
            }}
            className={cn(
              'absolute rounded border px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-wide backdrop-blur-sm',
              isImpact
                ? 'border-white/10 bg-ink-950/85 text-slate-400'
                : 'border-cyan-400/25 bg-ink-950/90 text-cyan-200/90',
              selected &&
                'border-cyan-300/60 bg-ink-950 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.25)]',
            )}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      ) : null}
    </>
  )
}
