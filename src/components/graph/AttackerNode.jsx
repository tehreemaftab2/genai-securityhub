import { Handle, Position } from '@xyflow/react'
import { UserX } from 'lucide-react'
import { cn } from '../../utils/cn.js'

/**
 * Red, circular attacker entity. The right-hand handle is the origin of every
 * outbound "delivered via channel" relationship in the left → right flow.
 */
export default function AttackerNode({ data, selected }) {
  return (
    <div
      className={cn(
        'relative flex size-[124px] flex-col items-center justify-center rounded-full border-2 px-3 text-center transition-all duration-150',
        selected
          ? 'border-red-400 bg-red-500/15 shadow-[0_0_0_4px_rgba(248,113,113,0.16),0_22px_44px_-22px_rgba(239,68,68,0.65)]'
          : 'border-red-400/35 bg-red-500/[0.07] shadow-[0_18px_36px_-26px_rgba(239,68,68,0.75)] hover:border-red-400/60 hover:bg-red-500/[0.11]',
      )}
    >
      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        style={{
          width: 8,
          height: 8,
          background: 'rgba(248, 113, 113, 0.85)',
          border: '2px solid #080e18',
        }}
      />

      <span className="flex size-8 items-center justify-center rounded-full border border-red-400/30 bg-red-500/10 text-red-300">
        <UserX className="size-4" strokeWidth={1.8} />
      </span>

      <p className="mt-1.5 font-mono text-[11px] font-semibold tracking-wide text-red-100">
        {data.id}
      </p>
      <p className="mt-0.5 text-[10px] text-red-300/60">
        {data.alertCount} {data.alertCount === 1 ? 'alert' : 'alerts'}
      </p>
    </div>
  )
}
