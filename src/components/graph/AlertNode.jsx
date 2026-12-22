import { Handle, Position } from '@xyflow/react'
import AlertStatusBadge from '../common/AlertStatusBadge.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import { useActionState } from '../../context/ActionContext.jsx'
import { cn } from '../../utils/cn.js'
import { getChannelIcon } from '../../utils/channelIcons.js'

const RISK_ACCENTS = {
  Critical: '#f87171',
  High: '#fb923c',
  Medium: '#fbbf24',
  Low: '#34d399',
}

/**
 * Rectangular alert card. Inbound handle on the left, outbound handle on the
 * right, so the horizontal lane reads attacker → alert → victim.
 */
export default function AlertNode({ data, selected }) {
  const { getAlertStatus } = useActionState()
  const { alert } = data
  const ChannelIcon = getChannelIcon(alert.channel)

  return (
    <div
      className={cn(
        'relative flex h-[90px] w-[196px] flex-col justify-center overflow-hidden rounded-xl border bg-ink-900/95 px-2.5 text-left shadow-[0_18px_36px_-26px_rgba(2,6,23,0.9)] transition-all duration-150',
        selected
          ? 'border-cyan-400/70 shadow-[0_0_0_3px_rgba(34,211,238,0.16),0_22px_44px_-24px_rgba(8,145,178,0.7)]'
          : 'border-white/10 hover:border-white/25',
      )}
    >
      <Handle
        type="target"
        position={Position.Left}
        isConnectable={false}
        style={{
          width: 7,
          height: 7,
          background: 'rgba(34, 211, 238, 0.75)',
          border: '2px solid #080e18',
        }}
      />

      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-0.5"
        style={{ background: RISK_ACCENTS[alert.risk_level] }}
      />

      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold text-slate-200">
          {alert.id}
        </span>
        <RiskBadge level={alert.risk_level} />
      </div>

      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-400">
          <ChannelIcon className="size-3.5 text-slate-500" strokeWidth={1.8} />
          {alert.channel}
        </span>
        <AlertStatusBadge status={getAlertStatus(alert)} />
      </div>

      <p
        className="mt-1 truncate text-[10px] text-slate-500"
        title={alert.title}
      >
        {alert.title}
      </p>

      <Handle
        type="source"
        position={Position.Right}
        isConnectable={false}
        style={{
          width: 7,
          height: 7,
          background: 'rgba(34, 211, 238, 0.75)',
          border: '2px solid #080e18',
        }}
      />
    </div>
  )
}
