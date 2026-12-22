import {
  ArrowRight,
  Link2,
  ShieldAlert,
  UserRound,
  UserX,
  X,
} from 'lucide-react'
import AlertStatusBadge from '../common/AlertStatusBadge.jsx'
import Button from '../common/Button.jsx'
import RiskBadge from '../common/RiskBadge.jsx'
import { cn } from '../../utils/cn.js'
import { useActionState } from '../../context/ActionContext.jsx'
import { formatAlertTimestamp } from '../../utils/alerts.js'
import { getChannelIcon } from '../../utils/channelIcons.js'

const META = {
  attacker: {
    label: 'Attacker entity',
    Icon: UserX,
    chip: 'border-red-400/30 bg-red-500/10 text-red-300',
  },
  victim: {
    label: 'Victim entity',
    Icon: UserRound,
    chip: 'border-sky-400/30 bg-sky-500/10 text-sky-300',
  },
  alert: {
    label: 'Alert event',
    Icon: ShieldAlert,
    chip: 'border-amber-400/30 bg-amber-500/10 text-amber-300',
  },
  relationship: {
    label: 'Relationship',
    Icon: Link2,
    chip: 'border-cyan-400/30 bg-cyan-500/10 text-cyan-300',
  },
}

function Section({ title, children }) {
  return (
    <section className="space-y-2">
      <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-slate-500">
        {title}
      </h3>
      {children}
    </section>
  )
}

function Row({ label, children, mono = false }) {
  return (
    <div className="flex items-start justify-between gap-3 text-xs">
      <span className="shrink-0 text-slate-500">{label}</span>
      <span
        className={cn(
          'min-w-0 text-right text-slate-200',
          mono && 'font-mono text-[11px]',
        )}
      >
        {children}
      </span>
    </div>
  )
}

function AlertMini({ alert }) {
  const { getAlertStatus } = useActionState()
  const ChannelIcon = getChannelIcon(alert.channel)

  return (
    <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium text-slate-300">
          {alert.id}
        </span>
        <RiskBadge level={alert.risk_level} />
      </div>
      <div className="mt-1.5 flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
          <ChannelIcon className="size-3" strokeWidth={1.8} />
          {alert.channel}
        </span>
        <AlertStatusBadge status={getAlertStatus(alert)} />
      </div>
    </div>
  )
}

function AlertList({ alertIds, graph }) {
  return (
    <ul className="space-y-1.5">
      {alertIds.map((id) => {
        const alert = graph.alertById.get(id)
        return alert ? (
          <li key={id}>
            <AlertMini alert={alert} />
          </li>
        ) : null
      })}
    </ul>
  )
}

function EntityBody({ node, graph }) {
  const data = node.data
  const isVictim = data.kind === 'victim'

  return (
    <>
      <Section title="Entity">
        <Row label="Entity ID" mono>
          <span
            className={
              isVictim ? 'text-sky-200' : 'text-red-200'
            }
          >
            {data.id}
          </span>
        </Row>
        <Row label="Type">{isVictim ? 'Victim' : 'Attacker'}</Row>
        <Row label="Highest risk">
          <RiskBadge level={data.highestRisk} />
        </Row>
        {isVictim ? (
          <Row label="Attackers" mono>
            {data.attackerIds.join(', ')}
          </Row>
        ) : (
          <Row label="Victims" mono>
            {data.victimIds.join(', ')}
          </Row>
        )}
        {data.channels ? (
          <Row label="Channels">{data.channels.join(', ')}</Row>
        ) : null}
      </Section>

      <Section title={`Associated alerts · ${data.alertCount}`}>
        <AlertList alertIds={data.alertIds} graph={graph} />
      </Section>

      <Section title="Investigation">
        <Button
          variant="secondary"
          to={`/entities/${data.id}`}
          icon={isVictim ? UserRound : UserX}
          iconRight={ArrowRight}
          className="w-full"
        >
          Open entity investigation
        </Button>
      </Section>

      <Section title="Relationship">
        <p className="text-xs leading-relaxed text-slate-400">
          {isVictim
            ? `${data.id} is targeted by ${data.alertCount} ${
                data.alertCount === 1 ? 'alert' : 'alerts'
              } originating from ${data.attackerIds.join(', ')}.`
            : `${data.id} is linked to ${data.alertCount} ${
                data.alertCount === 1 ? 'alert' : 'alerts'
              } affecting ${data.victimIds.join(', ')} across ${data.channels.join(
                ', ',
              )}.`}
        </p>
      </Section>
    </>
  )
}

function AlertBody({ alert }) {
  const { getAlertStatus } = useActionState()
  const ChannelIcon = getChannelIcon(alert.channel)
  const { date, time } = formatAlertTimestamp(alert.timestamp)

  return (
    <>
      <Section title="Alert">
        <Row label="Alert ID" mono>
          {alert.id}
        </Row>
        <Row label="Risk">
          <RiskBadge level={alert.risk_level} />
        </Row>
        <Row label="Status">
          <AlertStatusBadge status={getAlertStatus(alert)} />
        </Row>
        <Row label="Channel">
          <span className="inline-flex items-center gap-1.5">
            <ChannelIcon className="size-3.5 text-slate-500" strokeWidth={1.8} />
            {alert.channel}
          </span>
        </Row>
        <Row label="Timestamp" mono>
          {date} · {time}
        </Row>
        <Row label="Source">{alert.source}</Row>
        <Row label="Attacker" mono>
          <span className="text-red-200">{alert.attacker_id}</span>
        </Row>
        <Row label="Victim" mono>
          <span className="text-sky-200">{alert.victim_id}</span>
        </Row>
      </Section>

      <Section title="Summary">
        <p className="text-xs leading-relaxed text-slate-400">{alert.summary}</p>
      </Section>

      <Section title="Relationship">
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px]">
          <span className="rounded border border-red-400/20 bg-red-500/10 px-1.5 py-0.5 text-red-200">
            {alert.attacker_id}
          </span>
          <ArrowRight className="size-3 text-slate-500" />
          <span className="rounded border border-cyan-400/20 bg-cyan-500/10 px-1.5 py-0.5 text-cyan-200">
            {alert.channel}
          </span>
          <ArrowRight className="size-3 text-slate-500" />
          <span className="rounded border border-sky-400/20 bg-sky-500/10 px-1.5 py-0.5 text-sky-200">
            {alert.victim_id}
          </span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Direct relationship encoded from the synthetic dataset.
        </p>
      </Section>

      <Section title="Investigation">
        <Button
          to={`/alerts/${alert.id}`}
          icon={ShieldAlert}
          iconRight={ArrowRight}
          className="w-full"
        >
          Open full investigation
        </Button>
        <p className="mt-2 text-[10px] leading-relaxed text-slate-500">
          Opens the complete alert workspace with timeline, related alerts,
          evidence and simulated remediation.
        </p>
      </Section>
    </>
  )
}

function EdgeBody({ edge, graph }) {
  const data = edge.data
  const alert = graph.alertById.get(data.alertId)
  const ChannelIcon = getChannelIcon(data.channel)

  return (
    <>
      <Section title="Relationship">
        <Row label="From" mono>
          <span className="text-red-200">{data.sourceLabel}</span>
        </Row>
        <Row label="To" mono>
          <span className="text-sky-200">{data.targetLabel}</span>
        </Row>
        <Row label="Channel">
          <span className="inline-flex items-center gap-1.5">
            <ChannelIcon className="size-3.5 text-slate-500" strokeWidth={1.8} />
            {data.channel}
          </span>
        </Row>
        <Row label="Alert" mono>
          {data.alertId}
        </Row>
      </Section>

      <Section title="Description">
        <p className="text-xs leading-relaxed text-slate-400">
          {data.description}
        </p>
      </Section>

      {alert ? (
        <Section title="Alert context">
          <AlertMini alert={alert} />
        </Section>
      ) : null}
    </>
  )
}

/**
 * Slide-over details drawer. It stays mounted so opening/closing can animate,
 * and renders attacker, victim, alert or relationship context.
 */
export default function GraphDetailsPanel({
  selection,
  graph,
  onClose,
}) {
  const node =
    selection?.type === 'node' ? graph.nodeById.get(selection.id) : null
  const edge =
    selection?.type === 'edge' ? graph.edgeById.get(selection.id) : null

  const open = Boolean(node || edge)
  const kind = edge ? 'relationship' : node?.data?.kind ?? 'relationship'
  const meta = META[kind] ?? META.relationship
  const Icon = meta.Icon
  const title = edge
    ? `${edge.data.sourceLabel} → ${edge.data.targetLabel}`
    : node?.data?.id ?? ''

  return (
    <aside
      aria-label="Entity details"
      aria-hidden={!open}
      className={cn(
        'absolute bottom-3 right-3 top-3 z-20 flex w-[320px] max-w-[calc(100%-1.5rem)] flex-col overflow-hidden rounded-xl border border-white/10 bg-ink-900/95 shadow-[0_30px_60px_-20px_rgba(2,6,23,0.95)] backdrop-blur transition-all duration-200',
        open
          ? 'translate-x-0 opacity-100'
          : 'pointer-events-none translate-x-6 opacity-0',
      )}
    >
      <div className="flex items-start justify-between gap-3 border-b border-white/[0.06] p-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={cn(
              'flex size-8 shrink-0 items-center justify-center rounded-lg border',
              meta.chip,
            )}
          >
            <Icon className="size-4" strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-slate-500">
              {meta.label}
            </p>
            <p className="truncate font-mono text-sm font-semibold text-white">
              {title}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close details"
          className="flex size-7 shrink-0 items-center justify-center rounded-md text-slate-500 transition-colors duration-150 hover:bg-white/[0.06] hover:text-slate-200"
        >
          <X className="size-4" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {edge ? (
          <EdgeBody edge={edge} graph={graph} />
        ) : node ? (
          node.data.kind === 'alert' ? (
            <AlertBody alert={node.data.alert} />
          ) : (
            <EntityBody node={node} graph={graph} />
          )
        ) : null}
      </div>
    </aside>
  )
}
