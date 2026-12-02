import React, { useEffect, useMemo, useState } from 'react';
import FSMDiagram from './FSMDiagram.jsx';
import { buildConversionWalkthrough } from './algorithms.js';

function ConvertedTableSoFar({ machine, tableHighlight }) {
  const isMoore = machine.type === 'moore';
  const hlRows = new Set(tableHighlight?.rows ?? []);
  const hlCol = tableHighlight?.inputCol ?? null;

  return (
    <div className="walkthrough-table-block">
      <div className="section-subtitle">Converted Table So Far</div>
      {machine.states.length === 0 ? (
        <div className="table-empty-note">
          No converted states created yet. Click <strong>Next</strong> to begin constructing the table.
        </div>
      ) : (
        <div className="table-scroll">
          <table className="trans-table walkthrough-table">
            <thead>
              <tr>
                <th>State</th>
                {isMoore && <th>Output</th>}
                {machine.inputAlphabet.map((sym) => (
                  <th
                    key={sym}
                    className={hlCol === sym ? 'wt-th-active' : ''}
                  >
                    on &apos;{sym}&apos;
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {machine.states.map((s) => {
                const isRowActive = hlRows.has(s);
                const isInit = s === machine.initialState;
                return (
                  <tr
                    key={s}
                    className={[
                      isInit ? 'initial-row' : '',
                      isRowActive ? 'wt-row-active' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    <td>
                      {isInit ? '→ ' : ''}
                      {s}
                    </td>
                    {isMoore && (
                      <td className="output-cell">
                        {machine.stateOutputs?.[s] ?? '—'}
                      </td>
                    )}
                    {machine.inputAlphabet.map((sym) => {
                      const t = machine.transitions.find(
                        (x) => x.state === s && x.input === sym
                      );
                      const isCellActive = isRowActive && hlCol === sym;
                      return (
                        <td
                          key={sym}
                          className={isCellActive ? 'wt-cell-active' : ''}
                        >
                          {t ? (
                            isMoore ? (
                              t.nextState
                            ) : (
                              `${t.nextState} / ${t.output}`
                            )
                          ) : (
                            <span className="missing-cell">—</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function WalkthroughTab({ loadedMachine, onGoToSimulator }) {
  const { finalMachine, steps } = useMemo(
    () => buildConversionWalkthrough(loadedMachine),
    [loadedMachine]
  );

  const [stepIdx, setStepIdx] = useState(0);

  // Reset to step 0 whenever the loaded machine changes
  useEffect(() => {
    setStepIdx(0);
  }, [loadedMachine]);

  if (!loadedMachine) {
    return (
      <div className="tab-content">
        <div className="section-title">Guided Conversion Walkthrough</div>
        <div className="empty-state">
          <span className="empty-icon">📖</span>
          <p>
            No machine loaded yet. Go to the <strong>Builder</strong> tab to define or load a machine.
          </p>
        </div>
      </div>
    );
  }

  const totalSteps = steps.length;
  const safeIdx = Math.min(stepIdx, Math.max(0, totalSteps - 1));
  const current = steps[safeIdx];

  const isMealySource = loadedMachine.type === 'mealy';
  const origTypeLabel = isMealySource ? 'Mealy' : 'Moore';
  const convTypeLabel = isMealySource ? 'Moore' : 'Mealy';

  const phaseLabels = {
    overview: 'Analyze',
    init: 'Initial State',
    states: 'State Splitting',
    transition: 'Transition',
    done: 'Completed',
  };

  return (
    <div className="tab-content">
      <div className="wt-header-row">
        <div>
          <div className="section-title">Guided Conversion Walkthrough</div>
          <div className="wt-subtitle">
            Step-by-step {origTypeLabel} → {convTypeLabel} construction
          </div>
        </div>
        <div className="machine-badge">
          <span className="badge-type">{loadedMachine.type.toUpperCase()}</span>
          <span className="badge-info">
            {loadedMachine.states.length} states · alphabet: {loadedMachine.inputAlphabet.join(', ')} · initial: {loadedMachine.initialState}
          </span>
        </div>
      </div>

      {/* Navigation controls + Progress dots */}
      <div className="wt-nav-bar">
        <div className="wt-nav-buttons">
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={safeIdx === 0}
          >
            ← Previous
          </button>
          <span className="wt-step-indicator" aria-live="polite">
            Step {safeIdx + 1} of {totalSteps}
          </span>
          <button
            type="button"
            className="btn-primary"
            onClick={() => setStepIdx((i) => Math.min(totalSteps - 1, i + 1))}
            disabled={safeIdx >= totalSteps - 1}
          >
            Next →
          </button>
        </div>

        <div className="wt-dots" role="tablist" aria-label="Walkthrough steps">
          {steps.map((s, idx) => {
            const stateClass =
              idx === safeIdx
                ? 'active'
                : idx < safeIdx
                  ? 'visited'
                  : '';
            return (
              <button
                key={s.index}
                type="button"
                role="tab"
                aria-selected={idx === safeIdx}
                aria-label={`Step ${idx + 1}: ${s.title}`}
                title={`Step ${idx + 1}: ${s.title}`}
                className={`wt-dot ${stateClass}`}
                onClick={() => setStepIdx(idx)}
              >
                {idx + 1}
              </button>
            );
          })}
        </div>
      </div>

      {/* Explanation Panel */}
      {current && (
        <div className={`wt-explanation-panel phase-${current.phase}`}>
          <div className="wt-exp-header">
            <span className="wt-phase-badge">
              {phaseLabels[current.phase] ?? current.phase}
            </span>
            <h3 className="wt-exp-title">{current.title}</h3>
          </div>

          <div className="wt-exp-grid">
            <div className="wt-exp-item">
              <span className="wt-exp-label">Operation</span>
              <p className="wt-exp-text">{current.operation}</p>
            </div>
            <div className="wt-exp-item">
              <span className="wt-exp-label">Why Required</span>
              <p className="wt-exp-text">{current.why}</p>
            </div>
            <div className="wt-exp-item">
              <span className="wt-exp-label">Considered Element</span>
              <p className="wt-exp-text wt-mono">{current.considered}</p>
            </div>
            <div className="wt-exp-item">
              <span className="wt-exp-label">Change in Converted Machine</span>
              <p className="wt-exp-text">{current.change}</p>
            </div>
          </div>

          <div className="wt-math-box">
            <span className="wt-exp-label">Mathematical Logic</span>
            <code className="wt-math-code">{current.math}</code>
          </div>
        </div>
      )}

      {/* Completion Summary Card */}
      {current?.phase === 'done' && current.summary && (
        <div className="wt-completion-card">
          <div className="wt-completion-header">
            <span className="wt-completion-icon">✓</span>
            <div>
              <div className="wt-completion-title">
                {current.summary.direction} Conversion Completed
              </div>
              <div className="wt-completion-sub">
                Original states: <strong>{current.summary.origStateCount}</strong> → Converted states: <strong>{current.summary.convStateCount}</strong>
              </div>
            </div>
            {onGoToSimulator && (
              <button
                type="button"
                className="btn-success"
                onClick={onGoToSimulator}
              >
                Verify in Section 6 (Simulator) →
              </button>
            )}
          </div>

          <div className="wt-completion-details">
            {current.summary.splitStates.length > 0 ? (
              <p>
                <strong>States split:</strong>{' '}
                {current.summary.splitStates
                  .map((s) => `${s.state} → {${s.copies.join(', ')}}`)
                  .join('; ')}
                .
              </p>
            ) : (
              <p>
                <strong>State splitting:</strong> No states required splitting during this conversion.
              </p>
            )}
            <p>
              The converted {convTypeLabel} machine preserves the input–output behavior of the original {origTypeLabel} machine.
              {isMealySource
                ? ` Note that the initial Moore state ${current.summary.initStateName}'s output (${current.summary.initOutput}) is excluded when comparing output sequences.`
                : ` Note that the original Moore start state ${current.summary.initStateName}'s pre-input output (${current.summary.initOutput}) is excluded when comparing output sequences.`}
              {' '}Use <strong>Section 6 (Simulator)</strong> to test input strings on both machines side by side.
            </p>
          </div>
        </div>
      )}

      {/* Side-by-Side Machine Diagrams */}
      {current && (
        <div className="fsm-diagram-row">
          <FSMDiagram
            machine={loadedMachine}
            title={`Original Machine — ${origTypeLabel}`}
            highlightedStates={current.origHighlight.states}
            highlightedTransitions={current.origHighlight.transitions}
            highlightColor="orange"
            dimUnrelated={current.origHighlight.dimUnrelated}
          />
          <FSMDiagram
            machine={current.builtMachine}
            layoutMachine={finalMachine}
            title={`Converted Machine (Building) — ${convTypeLabel}`}
            highlightedStates={current.convHighlight.states}
            highlightedTransitions={current.convHighlight.transitions}
            highlightColor="orange"
            dimUnrelated={current.convHighlight.dimUnrelated}
            emptyMessage="Step 1: Inspecting original machine. Advance to Next to construct states and transitions."
          />
        </div>
      )}

      {/* Dynamic Converted Table So Far */}
      {current && (
        <ConvertedTableSoFar
          machine={current.builtMachine}
          tableHighlight={current.tableHighlight}
        />
      )}
    </div>
  );
}
