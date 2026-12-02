import React, { useState } from 'react';
import FSMDiagram from './FSMDiagram.jsx';
import { exampleMealy, exampleMoore } from './examples.js';

const QUIZ_QUESTIONS = [
  {
    id: 'q1',
    prompt: 'In a Moore machine, what does the output depend on?',
    options: [
      'Only the current state',
      'Both the current state and the current input symbol',
      'Only the previous output symbol',
      'Only the transition label',
    ],
    answerIdx: 0,
    explanation:
      'In a Moore machine, the output function is λ: Q → Δ, so the output is determined solely by the current state.',
  },
  {
    id: 'q2',
    prompt:
      'For an input string of length n (n ≥ 1), how many outputs does a Moore machine produce (including the initial state)?',
    options: ['n − 1', 'n', 'n + 1', '2n'],
    answerIdx: 2,
    explanation:
      'A Moore machine emits an output immediately in its start state before reading any input, plus 1 output after each of the n input symbols — totaling n + 1 outputs (while a Mealy machine produces n outputs).',
  },
  {
    id: 'q3',
    prompt: 'When converting a Mealy machine to a Moore machine, why must a state sometimes be split?',
    options: [
      'Because Moore machines do not allow self-loops',
      'Because incoming transitions to that state produce different output symbols',
      'Because the input alphabet size doubles',
      'Because Moore machines cannot have an initial state',
    ],
    answerIdx: 1,
    explanation:
      'Each Moore state can have only one fixed output. If transitions entering state q in the Mealy machine emit different outputs (e.g. 0 and 1), q must be split into copies such as q_0 and q_1.',
  },
  {
    id: 'q4',
    prompt: 'Which formula defines the output function λ\'(q, a) when converting Moore → Mealy?',
    options: [
      'λ\'(q, a) = λ(q)',
      'λ\'(q, a) = λ(δ(q, a))',
      'λ\'(q, a) = δ(q, a)',
      'λ\'(q, a) = ε',
    ],
    answerIdx: 1,
    explanation:
      'When transitioning from q on input a to destination δ(q, a), the Moore machine outputs λ(δ(q, a)). Moving that output onto the edge gives λ\'(q, a) = λ(δ(q, a)).',
  },
];

export default function ConceptTab({ onTryMachine }) {
  const [selectedAnswers, setSelectedAnswers] = useState({});
  const [activeModel, setActiveModel] = useState('both'); // 'both' | 'mealy' | 'moore'

  const handleSelectOption = (qId, optIdx) => {
    setSelectedAnswers((prev) => ({ ...prev, [qId]: optIdx }));
  };

  const resetQuiz = () => setSelectedAnswers({});

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = QUIZ_QUESTIONS.filter(
    (q) => selectedAnswers[q.id] === q.answerIdx
  ).length;

  return (
    <div className="tab-content">
      <div className="wt-header-row">
        <div>
          <div className="section-title">Finite State Transducers: Mealy &amp; Moore Concepts</div>
          <div className="wt-subtitle">
            Formal definitions, comparison, conversion theory, and quick concept check
          </div>
        </div>
        {onTryMachine && (
          <div className="concept-quick-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onTryMachine(exampleMealy, 'Walkthrough')}
            >
              Try Mealy Example →
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onTryMachine(exampleMoore, 'Walkthrough')}
            >
              Try Moore Example →
            </button>
          </div>
        )}
      </div>

      {/* 1. Formal Definitions */}
      <section className="concept-section">
        <div className="section-subtitle">1. Formal 6-Tuple Definitions</div>
        <div className="concept-two-col">
          <div className="concept-card concept-card-mealy">
            <div className="concept-card-head">
              <span className="badge-type">MEALY MACHINE</span>
              <span className="concept-tag">Output on Transitions</span>
            </div>
            <p className="concept-desc">
              A Mealy machine is a deterministic finite-state transducer whose output depends on
              <strong> both the current state and the current input symbol</strong>. Outputs are
              labeled directly on transition arrows as <code>input / output</code>.
            </p>
            <div className="concept-tuple-box">
              <code>M = (Q, Σ, Δ, δ, λ, q₀)</code>
            </div>
            <ul className="concept-list">
              <li><code>Q</code> — Finite non-empty set of states</li>
              <li><code>Σ</code> — Finite input alphabet</li>
              <li><code>Δ</code> — Finite output alphabet</li>
              <li><code>δ : Q × Σ → Q</code> — State transition function</li>
              <li><code>λ : Q × Σ → Δ</code> — Output function (on each transition)</li>
              <li><code>q₀ ∈ Q</code> — Initial (start) state</li>
            </ul>
          </div>

          <div className="concept-card concept-card-moore">
            <div className="concept-card-head">
              <span className="badge-type">MOORE MACHINE</span>
              <span className="concept-tag">Output on States</span>
            </div>
            <p className="concept-desc">
              A Moore machine is a deterministic finite-state transducer whose output depends
              <strong> only on the current state</strong>. Each state node displays both its state
              name and its fixed output value <code>state | output</code>.
            </p>
            <div className="concept-tuple-box">
              <code>M = (Q, Σ, Δ, δ, λ, q₀)</code>
            </div>
            <ul className="concept-list">
              <li><code>Q</code> — Finite non-empty set of states</li>
              <li><code>Σ</code> — Finite input alphabet</li>
              <li><code>Δ</code> — Finite output alphabet</li>
              <li><code>δ : Q × Σ → Q</code> — State transition function</li>
              <li><code>λ : Q → Δ</code> — Output function (fixed per state)</li>
              <li><code>q₀ ∈ Q</code> — Initial (start) state</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 2. Comparison Table */}
      <section className="concept-section">
        <div className="section-subtitle">2. Mealy vs. Moore Comparison</div>
        <div className="table-scroll">
          <table className="trans-table concept-compare-table">
            <thead>
              <tr>
                <th>Property</th>
                <th>Mealy Machine</th>
                <th>Moore Machine</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Output Dependency</strong></td>
                <td>Current state &amp; current input: <code>λ(q, a)</code></td>
                <td>Current state only: <code>λ(q)</code></td>
              </tr>
              <tr>
                <td><strong>Where Output Appears</strong></td>
                <td>On transition edges (<code>a / y</code>)</td>
                <td>Inside state nodes (<code>q / y</code>)</td>
              </tr>
              <tr>
                <td><strong>Output for Empty Input (ε)</strong></td>
                <td>Produces no output (length <code>0</code>)</td>
                <td>Produces initial state output <code>λ(q₀)</code> (length <code>1</code>)</td>
              </tr>
              <tr>
                <td><strong>Output Length for Input of Length n</strong></td>
                <td><code>n</code> symbols</td>
                <td><code>n + 1</code> symbols (including initial <code>λ(q₀)</code>)</td>
              </tr>
              <tr>
                <td><strong>Number of States</strong></td>
                <td>Generally fewer or equal states</td>
                <td>Often requires more states (due to state splitting)</td>
              </tr>
              <tr>
                <td><strong>Input Response Timing</strong></td>
                <td>Reacts immediately on the transition (asynchronous to state hold)</td>
                <td>Synchronous with entering the destination state</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 3. Visual Anatomy */}
      <section className="concept-section">
        <div className="concept-anatomy-header">
          <div className="section-subtitle" style={{ marginBottom: 0 }}>
            3. Visual Structure Comparison
          </div>
          <div className="type-toggle">
            <button
              type="button"
              className={activeModel === 'both' ? 'active' : ''}
              onClick={() => setActiveModel('both')}
            >
              Side-by-Side
            </button>
            <button
              type="button"
              className={activeModel === 'mealy' ? 'active' : ''}
              onClick={() => setActiveModel('mealy')}
            >
              Mealy Only
            </button>
            <button
              type="button"
              className={activeModel === 'moore' ? 'active' : ''}
              onClick={() => setActiveModel('moore')}
            >
              Moore Only
            </button>
          </div>
        </div>

        <div className={activeModel === 'both' ? 'fsm-diagram-row' : 'concept-single-diagram'}>
          {(activeModel === 'both' || activeModel === 'mealy') && (
            <FSMDiagram
              machine={exampleMealy}
              title="Example Mealy — Outputs on Edges (input/output)"
            />
          )}
          {(activeModel === 'both' || activeModel === 'moore') && (
            <FSMDiagram
              machine={exampleMoore}
              title="Example Moore — Outputs Inside Nodes"
            />
          )}
        </div>
      </section>

      {/* 4. Conversion Theory */}
      <section className="concept-section">
        <div className="section-subtitle">4. Equivalence &amp; Conversion Rules</div>
        <div className="concept-two-col">
          <div className="concept-card">
            <h3 className="concept-card-title">Mealy → Moore (State Splitting)</h3>
            <ol className="concept-steps-list">
              <li>
                <strong>Dummy Start State:</strong> Create <code>q₀_START</code> with neutral
                output <code>ε</code> because a Mealy machine emits nothing before the first input.
              </li>
              <li>
                <strong>Collect Incoming Outputs:</strong> For each reachable state <code>p</code>,
                inspect all incoming transitions <code>q --a/y--&gt; p</code> and collect the set
                of distinct outputs <code>y</code>.
              </li>
              <li>
                <strong>Split States if Needed:</strong> Create one Moore state <code>p_y</code>{' '}
                (with fixed output <code>y</code>) for each distinct incoming output <code>y</code>.
              </li>
              <li>
                <strong>Rewire Transitions:</strong> For each copy <code>p_y</code> and input{' '}
                <code>a</code>, if Mealy has <code>p --a/z--&gt; r</code>, wire{' '}
                <code>p_y --a--&gt; r_z</code>.
              </li>
            </ol>
            <div className="concept-note">
              <strong>Equivalence Note:</strong> Exclude the initial <code>ε</code> output of{' '}
              <code>q₀_START</code> when comparing Moore output sequences against the Mealy machine.
            </div>
          </div>

          <div className="concept-card">
            <h3 className="concept-card-title">Moore → Mealy (Edge Labeling)</h3>
            <ol className="concept-steps-list">
              <li>
                <strong>Preserve States:</strong> Keep the exact state set <code>Q&apos; = Q</code>{' '}
                and start state <code>q&apos;₀ = q₀</code>. No state splitting is ever required.
              </li>
              <li>
                <strong>Preserve Targets:</strong> Every transition keeps the same source and
                destination state: <code>δ&apos;(q, a) = δ(q, a)</code>.
              </li>
              <li>
                <strong>Move Destination Output to Edge:</strong> Assign each transition the fixed
                output of its destination state:
                <div className="concept-formula">λ&apos;(q, a) = λ(δ(q, a))</div>
              </li>
            </ol>
            <div className="concept-note">
              <strong>Equivalence Note:</strong> Exclude the original Moore machine&apos;s initial
              pre-input output <code>λ(q₀)</code> when comparing output sequences for non-empty
              inputs.
            </div>
          </div>
        </div>
      </section>

      {/* 5. Interactive Concept Check */}
      <section className="concept-section">
        <div className="concept-quiz-header">
          <div>
            <div className="section-subtitle" style={{ marginBottom: 2 }}>
              5. Quick Concept Check
            </div>
            <p className="info-text">
              Test your understanding of Mealy and Moore machines.
              {answeredCount > 0 && (
                <>
                  {' '}Score: <strong>{correctCount} / {QUIZ_QUESTIONS.length}</strong>
                </>
              )}
            </p>
          </div>
          {answeredCount > 0 && (
            <button type="button" className="btn-secondary" onClick={resetQuiz}>
              ↺ Reset Quiz
            </button>
          )}
        </div>

        <div className="concept-quiz-grid">
          {QUIZ_QUESTIONS.map((q, qi) => {
            const chosen = selectedAnswers[q.id];
            const isAnswered = chosen !== undefined;
            const isCorrect = chosen === q.answerIdx;

            return (
              <div key={q.id} className="concept-quiz-card">
                <div className="concept-quiz-q">
                  <span className="concept-q-num">Q{qi + 1}.</span> {q.prompt}
                </div>
                <div className="concept-quiz-options">
                  {q.options.map((opt, oi) => {
                    let cls = 'concept-opt-btn';
                    if (isAnswered) {
                      if (oi === q.answerIdx) cls += ' opt-correct';
                      else if (oi === chosen) cls += ' opt-wrong';
                    }
                    return (
                      <button
                        key={oi}
                        type="button"
                        className={cls}
                        onClick={() => handleSelectOption(q.id, oi)}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {isAnswered && (
                  <div className={`concept-quiz-feedback ${isCorrect ? 'fb-ok' : 'fb-err'}`}>
                    <strong>{isCorrect ? '✓ Correct: ' : '✗ Not quite: '}</strong>
                    {q.explanation}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
