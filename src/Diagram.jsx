import React, { useMemo } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MarkerType,
  EdgeLabelRenderer,
} from '@xyflow/react';
import dagre from 'dagre';
import '@xyflow/react/dist/style.css';

const NODE_R = 46;

// ── Custom state node ──────────────────────────────────────────────────────
function StateNode({ data }) {
  const { label, output, isMoore, isInitial, isHighlight, isActive } = data;

  const bg     = isActive    ? '#16a34a'
               : isHighlight ? '#f59e0b'
               : isInitial   ? '#6366f1'
               :               '#1e293b';
  const border = isActive    ? '#4ade80'
               : isHighlight ? '#fbbf24'
               : isInitial   ? '#818cf8'
               :               '#475569';
  const glow   = isActive    ? '0 0 0 4px rgba(34,197,94,0.28)'
               : isInitial && !isHighlight ? '0 0 0 4px rgba(99,102,241,0.22)'
               :               'none';
  const size   = NODE_R * 2;

  return (
    <div
      style={{
        width: size, height: size,
        borderRadius: '50%',
        background: bg,
        border: `2.5px solid ${border}`,
        boxShadow: glow,
        display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        overflow: 'hidden', userSelect: 'none', cursor: 'grab',
      }}
    >
      {isMoore ? (
        <>
          <span style={{ fontSize: 13, fontWeight: 700, color: '#f1f5f9', lineHeight: 1.2 }}>{label}</span>
          <div style={{ width: '60%', height: 1, background: border, margin: '4px 0' }} />
          <span style={{ fontSize: 11, fontWeight: 600, color: isActive ? '#bbf7d0' : '#c4b5fd', lineHeight: 1.2 }}>{output}</span>
        </>
      ) : (
        <span style={{ fontSize: 14, fontWeight: 700, color: '#f1f5f9', lineHeight: 1.2 }}>{label}</span>
      )}
    </div>
  );
}

// ── Start-arrow edge ───────────────────────────────────────────────────────
function StartArrowEdge({ targetX, targetY }) {
  const len = 38;
  return (
    <g>
      <defs>
        <marker id="start-arrow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
          <path d="M0,0 L0,6 L8,3 z" fill="#94a3b8" />
        </marker>
      </defs>
      <line
        x1={targetX - NODE_R - len} y1={targetY}
        x2={targetX - NODE_R - 2}  y2={targetY}
        stroke="#94a3b8" strokeWidth={2}
        markerEnd="url(#start-arrow)"
      />
    </g>
  );
}

// ── Self-loop edge ─────────────────────────────────────────────────────────
function SelfLoopEdge({ id, sourceX, sourceY, label, style, markerEnd }) {
  const r  = 38;
  const ox = NODE_R * 0.6;
  const d  = `M ${sourceX - ox} ${sourceY - 4}
    C ${sourceX - ox - r * 1.6} ${sourceY - r * 3.2}
      ${sourceX + ox + r * 1.6} ${sourceY - r * 3.2}
      ${sourceX + ox} ${sourceY - 4}`;
  const lx = sourceX;
  const ly = sourceY - r * 2.55;
  return (
    <>
      <path id={id} d={d} fill="none" style={style} markerEnd={markerEnd} className="react-flow__edge-path" />
      <EdgeLabelRenderer>
        <div className="nodrag nopan edge-label"
          style={{ position: 'absolute', transform: `translate(-50%,-50%) translate(${lx}px,${ly}px)` }}>
          {label}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

// ── Curved edge ────────────────────────────────────────────────────────────
function CurvedEdge({ id, sourceX, sourceY, targetX, targetY, label, style, markerEnd, data }) {
  const offset = data?.offset ?? 0;
  const mx  = (sourceX + targetX) / 2;
  const my  = (sourceY + targetY) / 2;
  const dx  = targetY - sourceY;
  const dy  = sourceX - targetX;
  const len = Math.sqrt(dx * dx + dy * dy) || 1;
  const cx  = mx + (dx / len) * offset;
  const cy  = my + (dy / len) * offset;
  const d   = `M ${sourceX} ${sourceY} Q ${cx} ${cy} ${targetX} ${targetY}`;
  return (
    <>
      <path id={id} d={d} fill="none" style={style} markerEnd={markerEnd} className="react-flow__edge-path" />
      <EdgeLabelRenderer>
        <div className="nodrag nopan edge-label"
          style={{ position: 'absolute', transform: `translate(-50%,-50%) translate(${cx}px,${cy}px)` }}>
          {label}
        </div>
      </EdgeLabelRenderer>
    </>
  );
}

const nodeTypes = { stateNode: StateNode };
const edgeTypes = { selfLoop: SelfLoopEdge, curved: CurvedEdge, startArrow: StartArrowEdge };

// ── Dagre layout ───────────────────────────────────────────────────────────
function layoutNodes(nodes, edges, machine) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 80, ranksep: 120, marginx: 60, marginy: 60 });

  const size = NODE_R * 2;
  nodes.forEach((n) => { if (n.id !== '__start__') g.setNode(n.id, { width: size, height: size }); });
  edges.forEach((e) => { if (e.type !== 'selfLoop' && e.source !== '__start__') g.setEdge(e.source, e.target); });

  dagre.layout(g);

  return nodes
    .map((n) => {
      if (n.id === '__start__') return n;
      const pos = g.node(n.id);
      return { ...n, position: { x: pos.x - NODE_R, y: pos.y - NODE_R } };
    })
    .map((n, _, arr) => {
      if (n.id !== '__start__') return n;
      const init = arr.find((x) => x.id === machine.initialState);
      return { ...n, position: { x: (init?.position.x ?? 0) - 60, y: (init?.position.y ?? 0) + NODE_R - 6 } };
    });
}

// ── Build graph ────────────────────────────────────────────────────────────
function buildGraph(machine, highlightStates = [], highlightTransition = null) {
  if (!machine) return { nodes: [], edges: [] };

  const isMoore = machine.type === 'moore';
  const hlSet   = new Set(highlightStates);
  // highlightTransition = { from, to } — the active edge to show green+dashed
  const htFrom  = highlightTransition?.from ?? null;
  const htTo    = highlightTransition?.to   ?? null;
  const size    = NODE_R * 2;

  const nodes = machine.states.map((s) => ({
    id: s,
    type: 'stateNode',
    data: {
      label:       s,
      output:      isMoore ? machine.stateOutputs?.[s] ?? '' : '',
      isMoore,
      isInitial:   s === machine.initialState,
      isHighlight: hlSet.has(s) && !(htFrom && htTo),  // amber only when no active transition
      isActive:    htFrom && htTo ? hlSet.has(s) : false, // green when active transition step
    },
    style:    { width: size, height: size },
    position: { x: 0, y: 0 },
  }));

  // Invisible start node
  nodes.push({
    id: '__start__',
    type: 'stateNode',
    data: { label: '', isMoore: false, isInitial: false, isHighlight: false, isActive: false },
    style: { width: 1, height: 1, opacity: 0, pointerEvents: 'none' },
    position: { x: 0, y: 0 },
    selectable: false, draggable: false,
  });

  // Group transition labels by (src, tgt)
  const pairLabels = {};
  machine.transitions.forEach((t) => {
    const key = `${t.state}::${t.nextState}`;
    if (!pairLabels[key]) pairLabels[key] = [];
    pairLabels[key].push(isMoore ? t.input : `${t.input}/${t.output}`);
  });

  const seen  = new Set();
  const edges = [];

  machine.transitions.forEach((t, idx) => {
    const key = `${t.state}::${t.nextState}`;
    if (seen.has(key)) return;
    seen.add(key);

    const label      = pairLabels[key].join(', ');
    const isSelf     = t.state === t.nextState;
    const hasReverse = !!pairLabels[`${t.nextState}::${t.state}`];

    // Is this the active transition?
    const isActiveEdge = htFrom && htTo && t.state === htFrom && t.nextState === htTo;
    // Fallback amber highlight (no active transition set)
    const isHlEdge     = !htFrom && hlSet.has(t.state) && hlSet.has(t.nextState);

    const stroke = isActiveEdge ? '#4ade80' : isHlEdge ? '#f59e0b' : '#64748b';
    const edgeStyle = {
      stroke,
      strokeWidth:     isActiveEdge ? 2.5 : isHlEdge ? 2.5 : 1.8,
      strokeDasharray: isActiveEdge ? '6 3' : 'none',
    };
    const marker = { type: MarkerType.ArrowClosed, color: stroke, width: 18, height: 18 };

    if (isSelf) {
      edges.push({ id: `e${idx}`, source: t.state, target: t.nextState, type: 'selfLoop', label, style: edgeStyle, markerEnd: marker });
    } else {
      edges.push({ id: `e${idx}`, source: t.state, target: t.nextState, type: 'curved', label, data: { offset: hasReverse ? 52 : 0 }, style: edgeStyle, markerEnd: marker });
    }
  });

  edges.push({ id: '__start_edge__', source: '__start__', target: machine.initialState, type: 'startArrow', style: {}, markerEnd: undefined });

  const laidOut = layoutNodes(nodes, edges, machine);
  return { nodes: laidOut, edges };
}

// ── Inner flow ─────────────────────────────────────────────────────────────
function FlowInner({ nodes, edges }) {
  return (
    <ReactFlow
      nodes={nodes} edges={edges}
      nodeTypes={nodeTypes} edgeTypes={edgeTypes}
      fitView fitViewOptions={{ padding: 0.28 }}
      minZoom={0.2} maxZoom={3}
      nodesDraggable nodesConnectable={false} elementsSelectable={false}
      attributionPosition="bottom-right"
    >
      <Background color="#334155" gap={22} size={1} />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}

// ── Public component ───────────────────────────────────────────────────────
// highlightTransition = { from: stateName, to: stateName } | null
export default function StateDiagram({ machine, highlightStates = [], highlightTransition = null, title }) {
  const { nodes, edges } = useMemo(
    () => buildGraph(machine, highlightStates, highlightTransition),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [machine, JSON.stringify(highlightStates), JSON.stringify(highlightTransition)]
  );

  if (!machine) {
    return (
      <div className="diagram-empty">
        <p>No machine loaded yet.</p>
      </div>
    );
  }

  return (
    <div className="diagram-wrapper">
      {title && <div className="diagram-title">{title}</div>}
      <ReactFlowProvider>
        <FlowInner nodes={nodes} edges={edges} />
      </ReactFlowProvider>
    </div>
  );
}
