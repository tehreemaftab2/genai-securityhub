import { Handle, Position } from '@xyflow/react'
import { UserRound } from 'lucide-react'
import { cn } from '../../utils/cn.js'

/**
 * Blue, circular victim entity. The left-hand handle receives every inbound
 * "targets" relationship in the left → right flow.
 */
export default function VictimNode({ data, selected }) {
  return (
    <div
      className={cn(
        'relative flex size-[124px] flex-col items-center justify-center rounded-full border-2 px-3 text-center transition-all duration-150',
        selected
          ? 'border-sky-400 bg-sky-500/15 shadow-[0_0_0_4px_rgba(56,189,248,0.16),0_22px_44px_-22px_rgba(14,165,233,0.6)]'
          : 'border-sky-400/35 bg-sky-500/[0.07] shadow-[0_18px_36px_-26px_rgba(14,165,233,0.7)] hover:border-sky-400/60 hover:bg-sky-500/[0.11]',
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={false}
        style={{
          width: 8,
          height: 8,
          background: 'rgba(56, 189, 248, 0.9)',
          border: '2px solid #080e18',
        }}
      />

      <span className="flex size-8 items-center justify-center rounded-full border border-sky-400/30 bg-sky-500/10 text-sky-300">
        <UserRound className="size-4" strokeWidth={1.8} />
      </span>

      <p className="mt-1.5 font-mono text-[11px] font-semibold tracking-wide text-sky-100">
        {data.id}
      </p>
      <p className="mt-0.5 text-[10px] text-sky-300/60">
        {data.alertCount} {data.alertCount === 1 ? 'alert' : 'alerts'}
      </p>
    </div>
  )
}
