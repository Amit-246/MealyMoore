import React, { useState, useCallback, useEffect } from 'react';
import FSMDiagram from './FSMDiagram.jsx';
import SimulatorTab from './SimulatorTab.jsx';
import WalkthroughTab from './WalkthroughTab.jsx';
import ConceptTab from './ConceptTab.jsx';
import {
  mealyToMoore,
  mooreToMealy,
  validateMealy,
  validateMoore,
} from './algorithms.js';
import { exampleMealy, exampleMoore } from './examples.js';
import { runAllTests } from './tests.js';
import './styles.css';

const TABS = ['Builder', 'Converter', 'Simulator', 'Walkthrough', 'Concept', 'Tests'];

// ── JSON editor — syncs when parent swaps the value prop ──────────────────
function JsonEditor({ value, onChange, label }) {
  const [text, setText] = useState(() => JSON.stringify(value, null, 2));
  const [err, setErr] = useState('');

  // Re-sync textarea when parent replaces the whole machine object
  useEffect(() => {
    setText(JSON.stringify(value, null, 2));
    setErr('');
  }, [value]);

  const handleChange = (e) => {
    const raw = e.target.value;
    setText(raw);
    try {
      const parsed = JSON.parse(raw);
      setErr('');
      onChange(parsed);
    } catch {
      setErr('Invalid JSON — fix syntax before loading.');
    }
  };

  return (
    <div className="json-editor">
      <label className="field-label">{label}</label>
      <textarea
        className={`json-textarea${err ? ' error' : ''}`}
        value={text}
        onChange={handleChange}
        rows={18}
        spellCheck={false}
        aria-label={label}
      />
      {err && <span className="error-text" role="alert">{err}</span>}
    </div>
  );
}

// ── Transition table ───────────────────────────────────────────────────────
function TransitionTable({ machine }) {
  if (!machine || !machine.states || !machine.inputAlphabet) return null;
  const isMoore = machine.type === 'moore';
  return (
    <div className="table-scroll">
      <table className="trans-table">
        <thead>
          <tr>
            <th>State</th>
            {isMoore && <th>Output</th>}
            {machine.inputAlphabet.map((sym) => (
              <th key={sym}>on '{sym}'</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {machine.states.map((s) => (
            <tr key={s} className={s === machine.initialState ? 'initial-row' : ''}>
              <td>{s === machine.initialState ? '→ ' : ''}{s}</td>
              {isMoore && <td className="output-cell">{machine.stateOutputs?.[s] ?? '—'}</td>}
              {machine.inputAlphabet.map((sym) => {
                const t = machine.transitions?.find(
                  (x) => x.state === s && x.input === sym
                );
                return (
                  <td key={sym}>
                    {t
                      ? isMoore
                        ? t.nextState
                        : `${t.nextState} / ${t.output}`
                      : <span className="missing-cell">—</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Builder tab ────────────────────────────────────────────────────────────
function BuilderTab({ onLoad }) {
  const [machineType, setMachineType] = useState('mealy');
  const [draft, setDraft] = useState(exampleMealy);
  const [errors, setErrors] = useState([]);
  const [validOk, setValidOk] = useState(false);

  const switchType = (t) => {
    setMachineType(t);
    setDraft(t === 'mealy' ? exampleMealy : exampleMoore);
    setErrors([]);
    setValidOk(false);
  };

  const validate = () => {
    const errs =
      (draft?.type === 'moore' || machineType === 'moore')
        ? validateMoore(draft)
        : validateMealy(draft);
    setErrors(errs);
    setValidOk(errs.length === 0);
    return errs.length === 0;
  };

  const handleLoad = () => {
    if (validate()) onLoad(draft);
  };

  const handleDraftChange = (v) => {
    setDraft(v);
    setErrors([]);
    setValidOk(false);
  };

  return (
    <div className="tab-content">
      <div className="builder-header">
        <span className="section-title">Machine Builder / JSON Editor</span>
        <div className="type-toggle">
          <button
            className={machineType === 'mealy' ? 'active' : ''}
            onClick={() => switchType('mealy')}
          >
            Mealy
          </button>
          <button
            className={machineType === 'moore' ? 'active' : ''}
            onClick={() => switchType('moore')}
          >
            Moore
          </button>
        </div>
      </div>

      <div className="builder-examples">
        <button className="btn-secondary" onClick={() => { setDraft(exampleMealy); setMachineType('mealy'); setErrors([]); setValidOk(false); }}>
          Load Mealy Example
        </button>
        <button className="btn-secondary" onClick={() => { setDraft(exampleMoore); setMachineType('moore'); setErrors([]); setValidOk(false); }}>
          Load Moore Example
        </button>
      </div>

      <div className="builder-hint">
        <span className="hint-icon">ℹ</span>
        {machineType === 'mealy'
          ? 'Mealy: each transition has an output. Format: { state, input, nextState, output }'
          : 'Moore: each state has an output in stateOutputs. Transitions: { state, input, nextState }'}
      </div>

      <JsonEditor
        label="Edit machine JSON:"
        value={draft}
        onChange={handleDraftChange}
      />

      {errors.length > 0 && (
        <div className="error-list" role="alert">
          {errors.map((e, i) => <div key={i} className="error-item">⚠ {e}</div>)}
        </div>
      )}

      {validOk && errors.length === 0 && (
        <div className="success-banner">✓ Machine is valid and ready to load.</div>
      )}

      <div className="builder-actions">
        <button className="btn-secondary" onClick={validate}>Validate</button>
        <button className="btn-success" onClick={handleLoad}>Load Machine →</button>
      </div>

      <div className="section-subtitle">Transition Table Preview</div>
      <TransitionTable machine={draft?.states ? draft : null} />
    </div>
  );
}

// ── Converter tab ──────────────────────────────────────────────────────────
function ConverterTab({ loadedMachine }) {
  const [result, setResult] = useState(null);
  const [errors, setErrors] = useState([]);

  const convert = () => {
    if (!loadedMachine) {
      setErrors(['No machine loaded. Use the Builder tab first.']);
      return;
    }
    const errs =
      loadedMachine.type === 'mealy'
        ? validateMealy(loadedMachine)
        : validateMoore(loadedMachine);
    if (errs.length) { setErrors(errs); return; }
    setErrors([]);

    if (loadedMachine.type === 'mealy') {
      const { machine } = mealyToMoore(loadedMachine);
      setResult({ converted: machine, direction: 'Mealy → Moore' });
    } else {
      const { machine } = mooreToMealy(loadedMachine);
      setResult({ converted: machine, direction: 'Moore → Mealy' });
    }
  };

  return (
    <div className="tab-content">
      <div className="section-title">Converter</div>

      {loadedMachine ? (
        <div className="machine-badge">
          <span className="badge-type">{loadedMachine.type.toUpperCase()}</span>
          <span className="badge-info">
            {loadedMachine.states.length} states · alphabet: {loadedMachine.inputAlphabet.join(', ')} · initial: {loadedMachine.initialState}
          </span>
        </div>
      ) : (
        <div className="empty-state">
          <span className="empty-icon">⚙</span>
          <p>No machine loaded yet. Go to the <strong>Builder</strong> tab to define or load a machine.</p>
        </div>
      )}

      <button className="btn-primary" onClick={convert} disabled={!loadedMachine}>
        Convert {loadedMachine ? (loadedMachine.type === 'mealy' ? 'Mealy → Moore' : 'Moore → Mealy') : ''}
      </button>

      {errors.length > 0 && (
        <div className="error-list" role="alert">
          {errors.map((e, i) => <div key={i} className="error-item">⚠ {e}</div>)}
        </div>
      )}

      {result && (
        <div className="result-section">
          <div className="result-title">{result.direction} Result</div>

          <div className="tables-grid">
            <div>
              <div className="section-subtitle">Original Machine</div>
              <TransitionTable machine={loadedMachine} />
            </div>
            <div>
              <div className="section-subtitle">Converted Machine</div>
              <TransitionTable machine={result.converted} />
            </div>
          </div>

          <div className="fsm-diagram-row">
            <FSMDiagram
              machine={loadedMachine}
              title={`Original — ${loadedMachine.type === 'mealy' ? 'Mealy' : 'Moore'}`}
            />
            <FSMDiagram
              machine={result.converted}
              title={`Converted — ${result.converted.type === 'mealy' ? 'Mealy' : 'Moore'}`}
            />
          </div>
        </div>
      )}
    </div>
  );
}

// ── Tests tab ──────────────────────────────────────────────────────────────
function TestsTab() {
  const [results, setResults] = useState(() => runAllTests());
  const [running, setRunning] = useState(false);

  const run = () => {
    setRunning(true);
    // Defer to next tick so the UI updates before the sync test run
    setTimeout(() => {
      const r = runAllTests();
      setResults(r);
      setRunning(false);
    }, 10);
  };

  const passed = results?.filter((r) => r.passed).length ?? 0;
  const failed = results?.filter((r) => !r.passed).length ?? 0;
  const total = results?.length ?? 0;
  const allPass = total > 0 && passed === total;

  return (
    <div className="tab-content">
      <div className="wt-header-row">
        <div>
          <div className="section-title">Automated Test Suite</div>
          <p className="info-text">
            {total} automated tests covering conversion correctness, walkthrough progression,
            simulation alignment, equivalence, validation, tokenization, and edge cases.
          </p>
        </div>
        <button type="button" className="btn-primary" onClick={run} disabled={running}>
          {running ? 'Running…' : '↻ Re-run All Tests'}
        </button>
      </div>

      {results && (
        <>
          <div className={`test-summary ${allPass ? 'all-pass' : 'some-fail'}`}>
            {allPass ? '✓ ' : '✗ '}
            {passed} / {total} automated test cases passed
            {failed > 0 ? ` (${failed} failed)` : ' — all checks passing'}
          </div>
          <div className="test-list">
            {results.map((r, i) => (
              <div key={i} className={`test-item ${r.passed ? 'pass' : 'fail'}`}>
                <span className="test-icon">{r.passed ? '✓' : '✗'}</span>
                <span className="test-name">
                  <span className="muted">#{i + 1} </span>
                  {r.name}
                </span>
                {!r.passed && (
                  <span className="test-error" title={r.error}>{r.error}</span>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── Root App ───────────────────────────────────────────────────────────────
export default function App() {
  const [activeTab, setActiveTab] = useState('Builder');
  const [loadedMachine, setLoadedMachine] = useState(null);

  const handleLoad = useCallback((machine) => {
    setLoadedMachine(machine);
    setActiveTab('Converter');
  }, []);

  const handleTryMachine = useCallback((machine, targetTab = 'Walkthrough') => {
    setLoadedMachine(machine);
    setActiveTab(targetTab);
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <div className="logo">
          <span className="logo-icon">⚙</span>
          <span className="logo-text">MealyMoore Studio</span>
        </div>
        <nav className="tab-nav" role="navigation" aria-label="Main tabs">
          {TABS.map((t) => (
            <button
              key={t}
              className={`tab-btn${activeTab === t ? ' active' : ''}`}
              onClick={() => setActiveTab(t)}
              aria-current={activeTab === t ? 'page' : undefined}
            >
              {t}
            </button>
          ))}
        </nav>
        {loadedMachine && (
          <div className="header-machine-badge">
            <span className="hm-dot" />
            {loadedMachine.type.toUpperCase()} loaded
          </div>
        )}
      </header>

      <main className="app-main">
        {activeTab === 'Builder'     && <BuilderTab onLoad={handleLoad} />}
        {activeTab === 'Converter'   && <ConverterTab loadedMachine={loadedMachine} />}
        {activeTab === 'Simulator'   && <SimulatorTab loadedMachine={loadedMachine} />}
        {activeTab === 'Walkthrough' && (
          <WalkthroughTab
            loadedMachine={loadedMachine}
            onGoToSimulator={() => setActiveTab('Simulator')}
          />
        )}
        {activeTab === 'Concept' && <ConceptTab onTryMachine={handleTryMachine} />}
        {activeTab === 'Tests'   && <TestsTab />}
      </main>
    </div>
  );
}
