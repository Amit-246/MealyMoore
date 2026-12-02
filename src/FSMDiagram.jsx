import React, { useEffect, useMemo, useRef, useState } from 'react';
import dagre from 'dagre';

// ── Constants ──────────────────────────────────────────────────────────────
const R       = 36;
const PAD     = 80;
const CURVE   = 62;
const ARROW_ID = (uid) => `ah-${uid}`;

// ── Colour palette ─────────────────────────────────────────────────────────
const C = {
  nodeFill:          '#1e293b',
  nodeBorder:        '#475569',
  initFill:          '#4338ca',
  initBorder:        '#818cf8',
  initGlow:          'rgba(99,102,241,0.30)',

  greenFill:         '#14532d',
  greenBorder:       '#4ade80',
  greenGlow:         'rgba(74,222,128,0.30)',
  greenLabelBg:      '#14532d',
  greenLabelText:    '#bbf7d0',

  orangeFill:        '#78350f',
  orangeBorder:      '#f59e0b',
  orangeGlow:        'rgba(245,158,11,0.34)',
  orangeLabelBg:     '#78350f',
  orangeLabelText:   '#fde68a',

  edge:              '#64748b',
  label:             '#e2e8f0',
  labelBg:           '#1e293b',
  divider:           '#475569',
  outputClr:         '#c4b5fd',
  startArrow:        '#94a3b8',
  text:              '#f1f5f9',
  border:            '#334155',
};

// ── Dagre layout ───────────────────────────────────────────────────────────
function computeLayout(states, transitions) {
  if (!states || states.length === 0) return {};
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: 'LR', nodesep: 95, ranksep: 140, marginx: PAD, marginy: PAD });
  states.forEach((s) => g.setNode(s, { width: R * 2, height: R * 2 }));
  const seen = new Set();
  transitions.forEach((t) => {
    if (t.state !== t.nextState) {
      const key = `${t.state}::${t.nextState}`;
      if (!seen.has(key)) {
        seen.add(key);
        g.setEdge(t.state, t.nextState);
      }
    }
  });
  dagre.layout(g);
  const pos = {};
  states.forEach((s) => {
    const n = g.node(s);
    pos[s] = n ? { x: n.x, y: n.y } : { x: PAD, y: PAD };
  });
  return pos;
}

// ── Geometry helpers ───────────────────────────────────────────────────────
function circleEdge(cx, cy, tx, ty, r = R) {
  const dx = tx - cx;
  const dy = ty - cy;
  const d  = Math.sqrt(dx * dx + dy * dy) || 1;
  return { x: cx + (dx / d) * r, y: cy + (dy / d) * r };
}

function perp(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const d  = Math.sqrt(dx * dx + dy * dy) || 1;
  return { x: -dy / d, y: dx / d };
}

// ── Build edge descriptors ─────────────────────────────────────────────────
function buildEdges(machine) {
  const isMoore = machine.type === 'moore';
  const pairLabels = {};
  const pairInputs = {};
  (machine.transitions || []).forEach((t) => {
    const key = `${t.state}::${t.nextState}`;
    if (!pairLabels[key]) {
      pairLabels[key] = [];
      pairInputs[key] = [];
    }
    pairLabels[key].push(isMoore ? t.input : `${t.input}/${t.output}`);
    pairInputs[key].push(t.input);
  });

  const seen = new Set();
  const edges = [];
  (machine.transitions || []).forEach((t, idx) => {
    const key = `${t.state}::${t.nextState}`;
    if (seen.has(key)) return;
    seen.add(key);
    edges.push({
      id:         `e${idx}-${t.state}-${t.nextState}`,
      src:        t.state,
      tgt:        t.nextState,
      label:      pairLabels[key].join(', '),
      inputs:     pairInputs[key],
      isSelf:     t.state === t.nextState,
      hasReverse: !!pairLabels[`${t.nextState}::${t.state}`],
    });
  });
  return edges;
}

// ── Path calculators ───────────────────────────────────────────────────────
function edgePath(sx, sy, tx, ty, offset) {
  if (offset === 0) {
    const s = circleEdge(sx, sy, tx, ty);
    const e = circleEdge(tx, ty, sx, sy);
    return {
      d:  `M ${s.x} ${s.y} L ${e.x} ${e.y}`,
      lx: (s.x + e.x) / 2,
      ly: (s.y + e.y) / 2,
    };
  }
  const p  = perp(sx, sy, tx, ty);
  const mx = (sx + tx) / 2 + p.x * offset;
  const my = (sy + ty) / 2 + p.y * offset;
  const s  = circleEdge(sx, sy, mx, my);
  const e  = circleEdge(tx, ty, mx, my);
  return {
    d:  `M ${s.x} ${s.y} Q ${mx} ${my} ${e.x} ${e.y}`,
    lx: 0.25 * s.x + 0.5 * mx + 0.25 * e.x,
    ly: 0.25 * s.y + 0.5 * my + 0.25 * e.y,
  };
}

function selfLoopPath(cx, cy) {
  const loopR = R + 3;
  const sa = (-145 * Math.PI) / 180;
  const ea = (-35 * Math.PI) / 180;
  const sx = cx + loopR * Math.cos(sa);
  const sy = cy + loopR * Math.sin(sa);
  const ex = cx + loopR * Math.cos(ea);
  const ey = cy + loopR * Math.sin(ea);
  const lift = R * 2.5;
  return {
    d:  `M ${sx} ${sy} C ${sx - 12} ${sy - lift} ${ex + 12} ${ey - lift} ${ex} ${ey}`,
    lx: cx,
    ly: cy - R - lift * 0.72,
  };
}

// ── SVG sub-components ─────────────────────────────────────────────────────
function ArrowMarker({ id, color }) {
  return (
    <marker id={id} markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
      <polygon points="0 0, 10 3.5, 0 7" fill={color} />
    </marker>
  );
}

function EdgeLabel({ x, y, text, activeColor }) {
  const w = Math.max(28, text.length * 6.9 + 14);
  const h = 21;
  const bg = activeColor === 'orange'
    ? C.orangeLabelBg
    : activeColor === 'green'
      ? C.greenLabelBg
      : C.labelBg;
  const stroke = activeColor === 'orange'
    ? C.orangeBorder
    : activeColor === 'green'
      ? C.greenBorder
      : C.border;
  const fg = activeColor === 'orange'
    ? C.orangeLabelText
    : activeColor === 'green'
      ? C.greenLabelText
      : C.label;

  return (
    <g>
      <rect
        x={x - w / 2}
        y={y - h / 2}
        width={w}
        height={h}
        rx={5}
        fill={bg}
        stroke={stroke}
        strokeWidth={activeColor ? 1.5 : 1}
      />
      <text
        x={x}
        y={y + 0.5}
        textAnchor="middle"
        dominantBaseline="middle"
        fontSize={11}
        fontWeight={600}
        fontFamily="'JetBrains Mono','Fira Code','Courier New',monospace"
        fill={fg}
      >
        {text}
      </text>
    </g>
  );
}

function StateNode({ cx, cy, label, output, isMoore, isInitial, highlightColor, dimmed }) {
  const isOrange = highlightColor === 'orange';
  const isGreen  = highlightColor === 'green';

  const fill   = isOrange ? C.orangeFill   : isGreen ? C.greenFill   : isInitial ? C.initFill   : C.nodeFill;
  const stroke = isOrange ? C.orangeBorder : isGreen ? C.greenBorder : isInitial ? C.initBorder : C.nodeBorder;
  const sw     = highlightColor || isInitial ? 2.6 : 2;
  const glow   = isOrange ? C.orangeGlow   : isGreen ? C.greenGlow   : isInitial ? C.initGlow   : null;
  const outClr = isOrange ? C.orangeLabelText : isGreen ? C.greenLabelText : C.outputClr;
  const divClr = isOrange ? C.orangeBorder : isGreen ? C.greenBorder : C.divider;

  return (
    <g style={{ opacity: dimmed ? 0.28 : 1, transition: 'opacity 0.2s ease' }}>
      {glow && <circle cx={cx} cy={cy} r={R + 5} fill="none" stroke={glow} strokeWidth={6} />}
      <circle cx={cx} cy={cy} r={R} fill={fill} stroke={stroke} strokeWidth={sw} />
      {isMoore ? (
        <>
          <text
            x={cx}
            y={cy - 7}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={12}
            fontWeight={700}
            fontFamily="'Inter','Segoe UI',system-ui,sans-serif"
            fill={C.text}
          >
            {label}
          </text>
          <line
            x1={cx - R * 0.56}
            y1={cy + 1}
            x2={cx + R * 0.56}
            y2={cy + 1}
            stroke={divClr}
            strokeWidth={1}
          />
          <text
            x={cx}
            y={cy + 13}
            textAnchor="middle"
            dominantBaseline="middle"
            fontSize={11}
            fontWeight={600}
            fontFamily="'Inter','Segoe UI',system-ui,sans-serif"
            fill={outClr}
          >
            {output}
          </text>
        </>
      ) : (
        <text
          x={cx}
          y={cy}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={13}
          fontWeight={700}
          fontFamily="'Inter','Segoe UI',system-ui,sans-serif"
          fill={C.text}
        >
          {label}
        </text>
      )}
    </g>
  );
}

function StartArrow({ cx, cy, markerId, dimmed }) {
  return (
    <g style={{ opacity: dimmed ? 0.35 : 1, transition: 'opacity 0.2s ease' }}>
      <line
        x1={cx - R - 46}
        y1={cy}
        x2={cx - R - 2}
        y2={cy}
        stroke={C.startArrow}
        strokeWidth={2}
        markerEnd={`url(#${markerId})`}
      />
      <text
        x={cx - R - 50}
        y={cy}
        textAnchor="end"
        dominantBaseline="middle"
        fontSize={10}
        fontWeight={600}
        fill={C.startArrow}
        fontFamily="'Inter','Segoe UI',system-ui,sans-serif"
      >
        start
      </text>
    </g>
  );
}

// ── FSM Canvas ─────────────────────────────────────────────────────────────
function FSMCanvas({
  machine,
  layoutMachine,
  uid,
  highlightedStates,
  highlightedTransitions,
  highlightColor,
  dimUnrelated,
  animateTransition,
  emptyMessage,
}) {
  const layoutTarget = layoutMachine && layoutMachine.states?.length > 0 ? layoutMachine : machine;

  const pos = useMemo(
    () =>
      layoutTarget && layoutTarget.states?.length > 0
        ? computeLayout(layoutTarget.states, layoutTarget.transitions || [])
        : {},
    [layoutTarget]
  );

  const edges = useMemo(
    () => (machine && machine.states?.length > 0 ? buildEdges(machine) : []),
    [machine]
  );

  if (!machine || !machine.states || machine.states.length === 0) {
    return (
      <div className="fsm-canvas-empty">
        <p>{emptyMessage || 'Constructing machine — advance steps to add states and transitions.'}</p>
      </div>
    );
  }

  const isMoore = machine.type === 'moore';
  const hlStateSet = new Set(highlightedStates);
  const hasAnyHighlight = hlStateSet.size > 0 || highlightedTransitions.length > 0;

  // Keep endpoint nodes of highlighted transitions visible
  const endpointSet = new Set();
  highlightedTransitions.forEach((ht) => {
    if (ht.from) endpointSet.add(ht.from);
    if (ht.to) endpointSet.add(ht.to);
  });

  // ViewBox based on layoutTarget so progressive additions stay stable
  const vbStates = layoutTarget.states.filter((s) => pos[s]);
  const xs = vbStates.map((s) => pos[s].x);
  const ys = vbStates.map((s) => pos[s].y);
  const hasSelfLoop = (layoutTarget.transitions || []).some((t) => t.state === t.nextState);
  const topExtra = hasSelfLoop ? 44 : 0;

  const minX = Math.min(...xs) - R - PAD;
  const minY = Math.min(...ys) - R - PAD - topExtra;
  const maxX = Math.max(...xs) + R + PAD;
  const maxY = Math.max(...ys) + R + PAD;

  const initStateName = layoutTarget.initialState || machine.initialState;
  const initX = initStateName && pos[initStateName] ? pos[initStateName].x : Math.min(...xs);
  const leftPad = initX - R - 74 < minX ? 46 : 0;
  const vbX = minX - leftPad;
  const vbW = Math.max(240, maxX - vbX);
  const vbH = Math.max(180, maxY - minY);

  const arrowId       = ARROW_ID(uid);
  const arrowGreenId  = `${arrowId}-green`;
  const arrowOrangeId = `${arrowId}-orange`;
  const startArrId    = `${arrowId}-start`;

  const isEdgeHighlighted = (e) =>
    highlightedTransitions.some(
      (ht) =>
        ht.from === e.src &&
        ht.to === e.tgt &&
        (ht.input === undefined || ht.input === null || e.inputs.includes(ht.input))
    );

  return (
    <svg
      viewBox={`${vbX} ${minY} ${vbW} ${vbH}`}
      width="100%"
      height="100%"
      style={{ display: 'block', overflow: 'visible' }}
    >
      <defs>
        <ArrowMarker id={arrowId}       color={C.edge} />
        <ArrowMarker id={arrowGreenId}  color={C.greenBorder} />
        <ArrowMarker id={arrowOrangeId} color={C.orangeBorder} />
        <ArrowMarker id={startArrId}    color={C.startArrow} />
      </defs>

      {/* Edges */}
      {edges.map((e) => {
        const sp = pos[e.src];
        const tp = pos[e.tgt];
        if (!sp || !tp) return null;

        const isAct = isEdgeHighlighted(e);
        const edgeColor = isAct
          ? highlightColor === 'orange'
            ? C.orangeBorder
            : C.greenBorder
          : C.edge;
        const markerId = isAct
          ? highlightColor === 'orange'
            ? arrowOrangeId
            : arrowGreenId
          : arrowId;

        const geo = e.isSelf
          ? selfLoopPath(sp.x, sp.y)
          : edgePath(sp.x, sp.y, tp.x, tp.y, e.hasReverse ? CURVE : 0);

        const edgeDimmed = dimUnrelated && hasAnyHighlight && !isAct;
        const shouldAnimate = isAct && animateTransition;

        return (
          <g
            key={e.id}
            style={{ opacity: edgeDimmed ? 0.2 : 1, transition: 'opacity 0.2s ease' }}
          >
            <path
              d={geo.d}
              fill="none"
              stroke={edgeColor}
              strokeWidth={isAct ? 2.7 : 1.8}
              strokeDasharray={isAct ? (shouldAnimate ? '8 5' : '7 3') : undefined}
              className={shouldAnimate ? 'fsm-edge-animated' : undefined}
              markerEnd={`url(#${markerId})`}
            />
            <EdgeLabel
              x={geo.lx}
              y={geo.ly}
              text={e.label}
              activeColor={isAct ? highlightColor : null}
            />
          </g>
        );
      })}

      {/* Start arrow */}
      {machine.initialState && pos[machine.initialState] && (
        <StartArrow
          cx={pos[machine.initialState].x}
          cy={pos[machine.initialState].y}
          markerId={startArrId}
          dimmed={
            dimUnrelated &&
            hasAnyHighlight &&
            !hlStateSet.has(machine.initialState) &&
            !endpointSet.has(machine.initialState)
          }
        />
      )}

      {/* State nodes */}
      {machine.states.map((s) => {
        if (!pos[s]) return null;
        const isHl = hlStateSet.has(s);
        const isEndpoint = endpointSet.has(s);
        const dimmed = dimUnrelated && hasAnyHighlight && !isHl && !isEndpoint;

        return (
          <StateNode
            key={s}
            cx={pos[s].x}
            cy={pos[s].y}
            label={s}
            output={isMoore ? (machine.stateOutputs?.[s] ?? '') : ''}
            isMoore={isMoore}
            isInitial={s === machine.initialState}
            highlightColor={isHl ? highlightColor : null}
            dimmed={dimmed}
          />
        );
      })}
    </svg>
  );
}

// ── Zoom/pan wrapper ───────────────────────────────────────────────────────
function ZoomPane({ children }) {
  const [scale, setScale] = useState(1);
  const [pan, setPan]     = useState({ x: 0, y: 0 });
  const paneRef  = useRef(null);
  const dragging = useRef(false);
  const last     = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const el = paneRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      setScale((s) => Math.min(4, Math.max(0.25, s * (e.deltaY > 0 ? 0.92 : 1.09))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onMouseDown = (e) => {
    dragging.current = true;
    last.current = { x: e.clientX, y: e.clientY };
  };
  const onMouseMove = (e) => {
    if (!dragging.current) return;
    setPan((p) => ({
      x: p.x + e.clientX - last.current.x,
      y: p.y + e.clientY - last.current.y,
    }));
    last.current = { x: e.clientX, y: e.clientY };
  };
  const onMouseUp = () => {
    dragging.current = false;
  };

  return (
    <div
      ref={paneRef}
      className="fsm-zoom-pane"
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
    >
      <div
        className="fsm-zoom-inner"
        style={{ transform: `translate(${pan.x}px,${pan.y}px) scale(${scale})` }}
      >
        {children}
      </div>
      <div className="fsm-zoom-controls">
        <button
          type="button"
          onClick={() => setScale((s) => Math.min(4, s * 1.2))}
          className="fsm-ctrl-btn"
          title="Zoom in"
        >
          +
        </button>
        <button
          type="button"
          onClick={() => setScale((s) => Math.max(0.25, s / 1.2))}
          className="fsm-ctrl-btn"
          title="Zoom out"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => {
            setScale(1);
            setPan({ x: 0, y: 0 });
          }}
          className="fsm-ctrl-btn"
          title="Reset view"
        >
          ⊡
        </button>
      </div>
    </div>
  );
}

// ── Public component ───────────────────────────────────────────────────────
let _uid = 0;
export default function FSMDiagram({
  machine,
  layoutMachine          = null,
  title,
  activeState            = null,
  activeTransition       = null,
  highlightedStates      = null,
  highlightedTransitions = null,
  highlightColor         = 'green',
  dimUnrelated           = false,
  animateTransition      = false,
  statusBadge            = null,
  emptyMessage           = '',
}) {
  const uid = useMemo(() => ++_uid, []);

  if (!machine) {
    return (
      <div className="diagram-empty">
        <p>No machine loaded yet.</p>
      </div>
    );
  }

  const statesList = highlightedStates ?? (activeState ? [activeState] : []);
  const transList  = highlightedTransitions ?? (activeTransition ? [activeTransition] : []);

  return (
    <div className="fsm-panel">
      {title && (
        <div className="fsm-panel-header">
          <span className="fsm-panel-title">{title}</span>
          <div className="fsm-panel-badges">
            {statusBadge && (
              <span className={`fsm-state-badge fsm-state-badge-${highlightColor}`}>
                {statusBadge}
              </span>
            )}
            <span className="fsm-panel-type">{machine.type.toUpperCase()}</span>
          </div>
        </div>
      )}
      <ZoomPane>
        <FSMCanvas
          machine={machine}
          layoutMachine={layoutMachine}
          uid={uid}
          highlightedStates={statesList}
          highlightedTransitions={transList}
          highlightColor={highlightColor}
          dimUnrelated={dimUnrelated}
          animateTransition={animateTransition}
          emptyMessage={emptyMessage}
        />
      </ZoomPane>
    </div>
  );
}
