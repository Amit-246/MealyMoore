import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import FSMDiagram from './FSMDiagram.jsx';
import {
  mealyToMoore,
  mooreToMealy,
  simulateMealy,
  simulateMoore,
  tokenizeInput,
} from './algorithms.js';

function buildSimulationData(loadedMachine, convMachine, rawInput) {
  if (!loadedMachine || !convMachine) {
    return { tokens: [], origTrace: [], convTrace: [], error: '' };
  }
  const { tokens, error } = tokenizeInput(rawInput, loadedMachine.inputAlphabet);
  if (error) {
    return { tokens: [], origTrace: [], convTrace: [], error };
  }
  if (tokens.length === 0) {
    return { tokens: [], origTrace: [], convTrace: [], error: '' };
  }

  const oSim =
    loadedMachine.type === 'mealy'
      ? simulateMealy(loadedMachine, tokens)
      : simulateMoore(loadedMachine, tokens);
  const cSim =
    convMachine.type === 'mealy'
      ? simulateMealy(convMachine, tokens)
      : simulateMoore(convMachine, tokens);

  if (oSim.error) {
    return { tokens: [], origTrace: [], convTrace: [], error: `Original: ${oSim.error}` };
  }
  if (cSim.error) {
    return { tokens: [], origTrace: [], convTrace: [], error: `Converted: ${cSim.error}` };
  }

  return {
    tokens,
    origTrace: oSim.trace,
    convTrace: cSim.trace,
    error: '',
  };
}

export default function SimulatorTab({ loadedMachine }) {
  const convMachine = useMemo(() => {
    if (!loadedMachine) return null;
    return loadedMachine.type === 'mealy'
      ? mealyToMoore(loadedMachine).machine
      : mooreToMealy(loadedMachine).machine;
  }, [loadedMachine]);

  const [inputStr, setInputStr] = useState('');
  const [simPos, setSimPos] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speedMs, setSpeedMs] = useState(550);
  const [actionHint, setActionHint] = useState('');

  const lastRowRef = useRef(null);

  // Reset simulation whenever loadedMachine changes
  useEffect(() => {
    setIsPlaying(false);
    setSimPos(0);
    setInputStr('');
    setActionHint('');
  }, [loadedMachine]);

  const simData = useMemo(
    () => buildSimulationData(loadedMachine, convMachine, inputStr),
    [loadedMachine, convMachine, inputStr]
  );

  const tokenLen = simData.tokens.length;
  const hasValidTokens = tokenLen > 0 && !simData.error;
  const allDone = hasValidTokens && simPos >= tokenLen;

  // Auto-play timer effect (respects live speed changes)
  useEffect(() => {
    if (!isPlaying) return undefined;
    if (!hasValidTokens || simPos >= tokenLen) {
      setIsPlaying(false);
      return undefined;
    }
    const timer = setTimeout(() => {
      setSimPos((prev) => {
        const next = prev + 1;
        if (next >= tokenLen) {
          setIsPlaying(false);
        }
        return Math.min(next, tokenLen);
      });
    }, speedMs);
    return () => clearTimeout(timer);
  }, [isPlaying, simPos, tokenLen, speedMs, hasValidTokens]);

  // Keep latest trace row scrolled into view
  useEffect(() => {
    lastRowRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [simPos]);

  const handleInputChange = (e) => {
    setIsPlaying(false);
    setSimPos(0);
    setActionHint('');
    setInputStr(e.target.value);
  };

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setSimPos(0);
    setActionHint('');
  }, []);

  const handleStep = () => {
    if (!hasValidTokens) {
      setActionHint(simData.error ? '' : 'Enter an input sequence or click Random first.');
      return;
    }
    if (simPos >= tokenLen) return;
    setIsPlaying(false);
    setActionHint('');
    setSimPos((p) => Math.min(tokenLen, p + 1));
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (!hasValidTokens) {
      setActionHint(simData.error ? '' : 'Enter an input sequence or click Random first.');
      return;
    }
    setActionHint('');
    if (simPos >= tokenLen) {
      setSimPos(0);
    }
    setIsPlaying(true);
  };

  const handleRunAll = () => {
    if (!hasValidTokens) {
      setActionHint(simData.error ? '' : 'Enter an input sequence or click Random first.');
      return;
    }
    setIsPlaying(false);
    setActionHint('');
    setSimPos(tokenLen);
  };

  const handleRandom = () => {
    if (!loadedMachine) return;
    setIsPlaying(false);
    setSimPos(0);
    setActionHint('');
    const alpha = loadedMachine.inputAlphabet;
    const len = 5 + Math.floor(Math.random() * 4); // 5..8 symbols
    const picked = Array.from(
      { length: len },
      () => alpha[Math.floor(Math.random() * alpha.length)]
    );
    const isMulti = alpha.some((s) => s.length > 1);
    setInputStr(isMulti ? picked.join(' ') : picked.join(''));
  };

  if (!loadedMachine || !convMachine) {
    return (
      <div className="tab-content">
        <div className="section-title">Simulation</div>
        <div className="empty-state">
          <span className="empty-icon">▶</span>
          <p>
            No machine loaded yet. Go to the <strong>Builder</strong> tab first.
          </p>
        </div>
      </div>
    );
  }

  const isMultiChar = loadedMachine.inputAlphabet.some((s) => s.length > 1);
  const origTypeLabel = loadedMachine.type === 'mealy' ? 'Mealy' : 'Moore';
  const convTypeLabel = convMachine.type === 'mealy' ? 'Mealy' : 'Moore';

  const origInitState = loadedMachine.initialState;
  const convInitState = convMachine.initialState;
  const origInitOut =
    loadedMachine.type === 'moore'
      ? loadedMachine.stateOutputs?.[origInitState] ?? '—'
      : null;
  const convInitOut =
    convMachine.type === 'moore'
      ? convMachine.stateOutputs?.[convInitState] ?? '—'
      : null;

  // Current diagram states and transitions
  const origCurState =
    hasValidTokens && simData.origTrace[simPos]
      ? simData.origTrace[simPos].state
      : origInitState;
  const convCurState =
    hasValidTokens && simData.convTrace[simPos]
      ? simData.convTrace[simPos].state
      : convInitState;

  const origActiveTrans =
    hasValidTokens && simPos > 0 && simData.origTrace[simPos]
      ? {
          from: simData.origTrace[simPos - 1].state,
          to: simData.origTrace[simPos].state,
          input: simData.origTrace[simPos].input,
        }
      : null;

  const convActiveTrans =
    hasValidTokens && simPos > 0 && simData.convTrace[simPos]
      ? {
          from: simData.convTrace[simPos - 1].state,
          to: simData.convTrace[simPos].state,
          input: simData.convTrace[simPos].input,
        }
      : null;

  // Execution trace rows (Row 0 always reflects initial states)
  const traceRows = [
    {
      step: 0,
      input: 'start',
      origTrans: origInitState,
      origOut: origInitOut !== null ? `${origInitOut} (init)` : '—',
      convTrans: convInitState,
      convOut: convInitOut !== null ? `${convInitOut} (init)` : '—',
      match: null,
    },
  ];

  if (hasValidTokens) {
    for (let i = 1; i <= simPos && i < simData.origTrace.length && i < simData.convTrace.length; i++) {
      const oPrev = simData.origTrace[i - 1];
      const oCur = simData.origTrace[i];
      const cPrev = simData.convTrace[i - 1];
      const cCur = simData.convTrace[i];
      traceRows.push({
        step: i,
        input: oCur.input,
        origFrom: oPrev.state,
        origTo: oCur.state,
        origTrans: `${oPrev.state} → ${oCur.state}`,
        origOut: oCur.output,
        convFrom: cPrev.state,
        convTo: cCur.state,
        convTrans: `${cPrev.state} → ${cCur.state}`,
        convOut: cCur.output,
        match: oCur.output === cCur.output,
      });
    }
  }

  // Status panel message
  const lastStepRow = simPos > 0 ? traceRows[traceRows.length - 1] : null;
  const fullOrigSeq = hasValidTokens
    ? simData.origTrace.slice(1).map((x) => x.output)
    : [];
  const fullConvSeq = hasValidTokens
    ? simData.convTrace.slice(1).map((x) => x.output)
    : [];
  const mismatchSteps = traceRows
    .filter((r) => r.step > 0 && r.match === false)
    .map((r) => r.step);
  const allMatched = allDone && mismatchSteps.length === 0;

  return (
    <div className="tab-content">
      <div className="wt-header-row">
        <div>
          <div className="section-title">Simulation</div>
          <div className="wt-subtitle">
            Simultaneous execution on Original ({origTypeLabel}) and Converted ({convTypeLabel}) machines
          </div>
        </div>
        <div className="machine-badge">
          <span className="badge-type">{loadedMachine.type.toUpperCase()}</span>
          <span className="badge-info">
            {loadedMachine.states.length} states · alphabet: {loadedMachine.inputAlphabet.join(', ')} · initial: {origInitState}
          </span>
        </div>
      </div>

      {/* Input & Controls */}
      <div className="sim-panel-card">
        <div className="sim-input-row">
          <input
            className="sim-input"
            placeholder={
              isMultiChar
                ? `Space or comma-separated symbols (${loadedMachine.inputAlphabet.join(', ')})`
                : `Enter symbols (${loadedMachine.inputAlphabet.join('')}) e.g. 011010 or 0, 1, 1`
            }
            value={inputStr}
            onChange={handleInputChange}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleStep();
            }}
            aria-label="Simulation input sequence"
          />
          <button
            type="button"
            className="btn-secondary"
            onClick={handleRandom}
          >
            🎲 Random
          </button>
        </div>

        {(simData.error || actionHint) && (
          <div className="error-list" role="alert">
            <div className="error-item">⚠ {simData.error || actionHint}</div>
          </div>
        )}

        <div className="sim-controls-bar">
          <div className="sim-controls">
            <button
              type="button"
              className="btn-primary"
              onClick={handleStep}
              disabled={!hasValidTokens || isPlaying || allDone}
            >
              ▶ Step
            </button>
            <button
              type="button"
              className={`btn-secondary${isPlaying ? ' active' : ''}`}
              onClick={handleTogglePlay}
              disabled={!hasValidTokens}
            >
              {isPlaying ? '⏸ Pause' : '▶ Play'}
            </button>
            <button
              type="button"
              className="btn-success"
              onClick={handleRunAll}
              disabled={!hasValidTokens || allDone}
            >
              ⏩ Run All
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleReset}
              disabled={simPos === 0 && !isPlaying}
            >
              ↺ Reset
            </button>
            {hasValidTokens && (
              <span className="sim-pos-badge">
                {allDone ? 'Completed · ' : ''}Step {simPos} / {tokenLen}
              </span>
            )}
          </div>

          <label className="sim-speed-control">
            <span className="sim-speed-label">Speed:</span>
            <input
              type="range"
              min={150}
              max={1400}
              step={50}
              value={1550 - speedMs}
              onChange={(e) => setSpeedMs(1550 - Number(e.target.value))}
              aria-label="Simulation speed"
            />
            <span className="sim-speed-val">{speedMs} ms/step</span>
          </label>
        </div>
      </div>

      {/* Simulation Status Panel */}
      <div
        className={`sim-status-panel ${
          allDone ? (allMatched ? 'status-ok' : 'status-fail') : simPos > 0 ? 'status-running' : 'status-ready'
        }`}
        aria-live="polite"
      >
        {simPos === 0 ? (
          <div className="sim-status-line">
            Ready. Both machines are in their start states ({origInitState} and {convInitState}).
          </div>
        ) : (
          <div className="sim-status-line">
            <strong>Step {lastStepRow.step}:</strong> Read input <code>{lastStepRow.input}</code>.{' '}
            Original: <code>{lastStepRow.origTrans}</code>, output <code>{lastStepRow.origOut}</code>.{' '}
            Converted: <code>{lastStepRow.convTrans}</code>, output <code>{lastStepRow.convOut}</code>.{' '}
            <span className={lastStepRow.match ? 'status-match-ok' : 'status-match-fail'}>
              {lastStepRow.match ? 'Outputs match.' : 'Outputs differ!'}
            </span>
          </div>
        )}

        {allDone && (
          <div className="sim-completion-box">
            <div className="sim-seq-compare">
              <span>
                <strong>Original outputs:</strong>{' '}
                <code>[{fullOrigSeq.join(', ')}]</code>
              </span>
              <span>
                <strong>Converted outputs:</strong>{' '}
                <code>[{fullConvSeq.join(', ')}]</code>
              </span>
            </div>
            <div className={allMatched ? 'sim-verdict-ok' : 'sim-verdict-fail'}>
              {allMatched
                ? '✓ Equivalence verified: both machines produced identical output sequences.'
                : `✗ Output mismatch detected at step(s): ${mismatchSteps.join(', ')}.`}
            </div>
          </div>
        )}
      </div>

      {/* Input & Output Tapes */}
      <div className="tapes-container">
        {/* Input Tape */}
        <div className="tape-row">
          <div className="tape-label">Input Tape</div>
          <div className="tape-cells">
            {!hasValidTokens ? (
              <span className="tape-empty">Enter valid input symbols above to populate the tape.</span>
            ) : (
              simData.tokens.map((tok, i) => {
                const isCurrent = simPos > 0 && i === simPos - 1;
                const isDone = simPos > 0 && i < simPos - 1;
                const cls = isCurrent
                  ? 'tape-cell-current'
                  : isDone
                    ? 'tape-cell-done'
                    : 'tape-cell-pending';
                return (
                  <div key={i} className={`tape-cell ${cls}`}>
                    <span className="tape-cell-idx">{i + 1}</span>
                    <span className="tape-cell-val">{tok}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Original Machine Output Tape */}
        <div className="tape-row">
          <div className="tape-label">
            Original ({origTypeLabel}) Output
          </div>
          <div className="tape-cells">
            {origInitOut !== null && (
              <div
                className="tape-init-pill"
                title="Moore initial state output before reading any input is excluded from output comparison"
              >
                <span className="tape-init-tag">Init ({origInitState}): {origInitOut}</span>
                <span className="tape-init-note">excluded from comparison</span>
              </div>
            )}
            {!hasValidTokens ? (
              <span className="tape-empty">—</span>
            ) : (
              simData.origTrace.slice(1).map((step, i) => {
                const revealed = i < simPos;
                const isCurrent = simPos > 0 && i === simPos - 1;
                return (
                  <div
                    key={i}
                    className={`tape-cell ${
                      isCurrent
                        ? 'tape-cell-current'
                        : revealed
                          ? 'tape-cell-revealed'
                          : 'tape-cell-pending'
                    }`}
                  >
                    <span className="tape-cell-idx">{i + 1}</span>
                    <span className="tape-cell-val">{revealed ? step.output : '·'}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Converted Machine Output Tape */}
        <div className="tape-row">
          <div className="tape-label">
            Converted ({convTypeLabel}) Output
          </div>
          <div className="tape-cells">
            {convInitOut !== null && (
              <div
                className="tape-init-pill"
                title="Moore initial state output before reading any input is excluded from output comparison"
              >
                <span className="tape-init-tag">Init ({convInitState}): {convInitOut}</span>
                <span className="tape-init-note">excluded from comparison</span>
              </div>
            )}
            {!hasValidTokens ? (
              <span className="tape-empty">—</span>
            ) : (
              simData.convTrace.slice(1).map((step, i) => {
                const revealed = i < simPos;
                const isCurrent = simPos > 0 && i === simPos - 1;
                const matches = step.output === simData.origTrace[i + 1]?.output;
                return (
                  <div
                    key={i}
                    className={`tape-cell ${
                      revealed && !matches
                        ? 'tape-cell-mismatch'
                        : isCurrent
                          ? 'tape-cell-current'
                          : revealed
                            ? 'tape-cell-revealed'
                            : 'tape-cell-pending'
                    }`}
                  >
                    <span className="tape-cell-idx">{i + 1}</span>
                    <span className="tape-cell-val">{revealed ? step.output : '·'}</span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Side-by-Side Animated Machine Diagrams */}
      <div className="fsm-diagram-row">
        <FSMDiagram
          machine={loadedMachine}
          title={`Original Machine — ${origTypeLabel}`}
          activeState={origCurState}
          activeTransition={origActiveTrans}
          highlightColor="green"
          animateTransition={true}
          statusBadge={`Current: ${origCurState}`}
        />
        <FSMDiagram
          machine={convMachine}
          title={`Converted Machine — ${convTypeLabel}`}
          activeState={convCurState}
          activeTransition={convActiveTrans}
          highlightColor="green"
          animateTransition={true}
          statusBadge={`Current: ${convCurState}`}
        />
      </div>

      {/* Execution Trace Table */}
      <div className="trace-section">
        <div className="sim-trace-heading">Execution Trace</div>
        <div className="table-scroll">
          <table className="trans-table exec-trace-table">
            <thead>
              <tr>
                <th className="et-th-center">#</th>
                <th className="et-th-center">Input</th>
                <th>Original Transition</th>
                <th className="et-th-center">Original Output</th>
                <th>Converted Transition</th>
                <th className="et-th-center">Converted Output</th>
                <th className="et-th-center">Match</th>
              </tr>
            </thead>
            <tbody>
              {traceRows.map((r) => {
                const isCurrent = r.step === simPos && simPos > 0;
                const isInit = r.step === 0;
                return (
                  <tr
                    key={r.step}
                    ref={isCurrent ? lastRowRef : null}
                    className={
                      isCurrent
                        ? 'trace-row-active'
                        : isInit
                          ? 'trace-row-init'
                          : ''
                    }
                  >
                    <td className="trace-step-num">{r.step}</td>
                    <td className="trace-input-sym">{r.input}</td>
                    <td className="trace-transition">{r.origTrans}</td>
                    <td className="trace-output">{r.origOut}</td>
                    <td className="trace-transition">{r.convTrans}</td>
                    <td className="trace-output">{r.convOut}</td>
                    <td
                      className={
                        r.match === null
                          ? 'trace-match-neutral'
                          : r.match
                            ? 'trace-match-ok'
                            : 'trace-match-fail'
                      }
                    >
                      {r.match === null ? '—' : r.match ? '✓' : '✗'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
