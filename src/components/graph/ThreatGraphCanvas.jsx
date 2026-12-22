import { useCallback, useEffect } from 'react'
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { Maximize, MousePointerClick, RotateCcw } from 'lucide-react'
import AttackerNode from './AttackerNode.jsx'
import VictimNode from './VictimNode.jsx'
import AlertNode from './AlertNode.jsx'
import RelationshipEdge from './RelationshipEdge.jsx'

const nodeTypes = {
  attacker: AttackerNode,
  victim: VictimNode,
  alert: AlertNode,
}

const edgeTypes = {
  relationship: RelationshipEdge,
}

function minimapColor(node) {
  if (node.type === 'attacker') return '#f87171'
  if (node.type === 'victim') return '#38bdf8'

  const risk = node.data?.alert?.risk_level
  if (risk === 'Critical') return '#ef4444'
  if (risk === 'High') return '#f97316'
  if (risk === 'Medium') return '#eab308'
  return '#22c55e'
}

function GraphFlow({ graph, visible, selection, onSelect, onReset }) {
  const [nodes, setNodes, onNodesChange] = useNodesState(visible.nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState(visible.edges)
  const { fitView } = useReactFlow()

  // Re-seed the canvas whenever the filter (visible subgraph) changes.
  useEffect(() => {
    const activeNode = selection?.type === 'node' ? selection.id : null
    const activeEdge = selection?.type === 'edge' ? selection.id : null

    setNodes(
      visible.nodes.map((node) => ({
        ...node,
        selected: node.id === activeNode,
      })),
    )
    setEdges(
      visible.edges.map((edge) => ({
        ...edge,
        selected: edge.id === activeEdge,
      })),
    )

    const timer = setTimeout(
      () => fitView({ padding: 0.12, duration: 320 }),
      80,
    )

    return () => clearTimeout(timer)
    // `selection` is intentionally read, not depended on, so selecting a node
    // never re-fits the viewport.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, setNodes, setEdges, fitView])

  // Keep React Flow's internal selection in sync with the page selection so the
  // details drawer close button and the canvas always agree. Selecting a node
  // also highlights every relationship attached to it.
  useEffect(() => {
    const selectedNodeId = selection?.type === 'node' ? selection.id : null

    setNodes((current) => {
      const next = current.map((node) => {
        const shouldSelect =
          selection?.type === 'node' && selection.id === node.id
        return Boolean(node.selected) === shouldSelect
          ? node
          : { ...node, selected: shouldSelect }
      })
      return next.some((node, index) => node !== current[index]) ? next : current
    })

    setEdges((current) => {
      const next = current.map((edge) => {
        const connectedToSelectedNode =
          Boolean(selectedNodeId) &&
          (edge.source === selectedNodeId || edge.target === selectedNodeId)
        const shouldSelect =
          selection?.type === 'edge'
            ? selection.id === edge.id
            : connectedToSelectedNode
        return Boolean(edge.selected) === shouldSelect
          ? edge
          : { ...edge, selected: shouldSelect }
      })
      return next.some((edge, index) => edge !== current[index]) ? next : current
    })
  }, [selection, setNodes, setEdges])

  const fit = useCallback(() => {
    fitView({ padding: 0.12, duration: 400 })
  }, [fitView])

  const reset = useCallback(() => {
    onReset?.()
    setNodes(graph.nodes.map((node) => ({ ...node, selected: false })))
    setEdges(graph.edges.map((edge) => ({ ...edge, selected: false })))
    setTimeout(() => fitView({ padding: 0.12, duration: 400 }), 60)
  }, [graph, onReset, setNodes, setEdges, fitView])

  return (
    <ReactFlow
      nodes={nodes}
      edges={edges}
      onNodesChange={onNodesChange}
      onEdgesChange={onEdgesChange}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodeClick={(_, node) => onSelect?.({ type: 'node', id: node.id })}
      onEdgeClick={(_, edge) => onSelect?.({ type: 'edge', id: edge.id })}
      onPaneClick={() => onSelect?.(null)}
      fitView
      fitViewOptions={{ padding: 0.12 }}
      minZoom={0.2}
      maxZoom={1.4}
      nodesConnectable={false}
      edgesReconnectable={false}
      deleteKeyCode={null}
      proOptions={{ hideAttribution: true }}
      className="!bg-transparent"
    >
      <Background
        variant={BackgroundVariant.Lines}
        gap={28}
        size={1}
        color="rgba(148, 163, 184, 0.08)"
      />

      <Controls showInteractive={false} position="bottom-left" />

      <MiniMap
        pannable
        zoomable
        position="bottom-right"
        className="hidden sm:block"
        maskColor="rgba(2, 6, 23, 0.7)"
        nodeColor={minimapColor}
        nodeStrokeWidth={2}
        nodeStrokeColor="rgba(8, 14, 24, 0.9)"
      />

      <Panel position="top-left" className="!m-3">
        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-ink-950/85 p-1 backdrop-blur">
          <button
            type="button"
            onClick={fit}
            title="Fit view"
            aria-label="Fit view"
            className="inline-flex size-7 items-center justify-center rounded-md text-slate-400 transition-colors duration-150 hover:bg-white/[0.08] hover:text-slate-100"
          >
            <Maximize className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={reset}
            title="Reset graph"
            aria-label="Reset graph"
            className="inline-flex size-7 items-center justify-center rounded-md text-slate-400 transition-colors duration-150 hover:bg-white/[0.08] hover:text-slate-100"
          >
            <RotateCcw className="size-3.5" />
          </button>
        </div>
      </Panel>

      {!selection ? (
        <Panel position="bottom-center" className="!m-3">
          <div className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-ink-950/85 px-3 py-1.5 text-[10px] text-slate-400 backdrop-blur sm:inline-flex">
            <MousePointerClick className="size-3" />
            Click an entity or relationship to inspect
          </div>
        </Panel>
      ) : null}
    </ReactFlow>
  )
}

/**
 * Interactive threat graph. Wrapped in its own provider so the page does not
 * need to know about React Flow's instance.
 */
export default function ThreatGraphCanvas(props) {
  return (
    <ReactFlowProvider>
      <GraphFlow {...props} />
    </ReactFlowProvider>
  )
}
