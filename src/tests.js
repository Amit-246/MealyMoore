import {
  mealyToMoore,
  mooreToMealy,
  simulateMealy,
  simulateMoore,
  checkEquivalence,
  tokenizeInput,
  validateMealy,
  validateMoore,
  buildConversionWalkthrough,
} from './algorithms.js';
import { exampleMealy, exampleMoore } from './examples.js';

// ── Test runner ────────────────────────────────────────────────────────────
function test(name, fn) {
  try {
    fn();
    return { name, passed: true };
  } catch (e) {
    return { name, passed: false, error: e.message };
  }
}

function assert(condition, msg) {
  if (!condition) throw new Error(msg ?? 'Assertion failed');
}

function assertEqual(a, b, msg) {
  const as = JSON.stringify(a);
  const bs = JSON.stringify(b);
  if (as !== bs) throw new Error(msg ?? `Expected ${bs} but got ${as}`);
}

// ── Test cases ─────────────────────────────────────────────────────────────
export function runAllTests() {
  const results = [];

  // 1. Basic Mealy → Moore conversion produces correct states
  results.push(test('Mealy→Moore: correct Moore states created', () => {
    const { machine } = mealyToMoore(exampleMealy);
    assert(machine.type === 'moore', 'type should be moore');
    assert(machine.states.includes(`${exampleMealy.initialState}_START`), 'initial dummy state missing');
    // B_0, B_1, C_0, A_1, A_0 should all exist
    const expected = ['B_0', 'B_1', 'C_0', 'A_1', 'A_0'];
    expected.forEach((s) => assert(machine.states.includes(s), `Missing state ${s}`));
  }));

  // 2. Basic Moore → Mealy conversion preserves states
  results.push(test('Moore→Mealy: states preserved', () => {
    const { machine } = mooreToMealy(exampleMoore);
    assert(machine.type === 'mealy', 'type should be mealy');
    assertEqual(machine.states, exampleMoore.states, 'states should be identical');
    assertEqual(machine.initialState, exampleMoore.initialState, 'initial state should be preserved');
  }));

  // 3. Moore → Mealy: output = g(destination)
  results.push(test('Moore→Mealy: transition output = g(dest)', () => {
    const { machine } = mooreToMealy(exampleMoore);
    machine.transitions.forEach((t) => {
      const expected = exampleMoore.stateOutputs[t.nextState];
      assertEqual(t.output, expected, `Transition ${t.state}--${t.input}-->${t.nextState}: expected output ${expected} got ${t.output}`);
    });
  }));

  // 4. State splitting: same dest, different outputs → different Moore states
  results.push(test('Mealy→Moore: state splitting for different outputs', () => {
    // A→B with output 0 and A→B with output 1 should create B_0 and B_1
    const { machine } = mealyToMoore(exampleMealy);
    assert(machine.states.includes('B_0'), 'B_0 missing');
    assert(machine.states.includes('B_1'), 'B_1 missing');
    assert(machine.stateOutputs['B_0'] === '0', 'B_0 output wrong');
    assert(machine.stateOutputs['B_1'] === '1', 'B_1 output wrong');
  }));

  // 5. Output equivalence: Mealy → Moore, various sequences
  results.push(test('Equivalence: Mealy→Moore on "0101"', () => {
    const { machine } = mealyToMoore(exampleMealy);
    const tokens = ['0', '1', '0', '1'];
    const eq = checkEquivalence(exampleMealy, machine, tokens);
    assert(!eq.error, eq.error);
    assert(eq.equivalent, `Outputs differ: [${eq.originalOutputs}] vs [${eq.convertedOutputs}]`);
  }));

  results.push(test('Equivalence: Mealy→Moore on "001"', () => {
    const { machine } = mealyToMoore(exampleMealy);
    const eq = checkEquivalence(exampleMealy, machine, ['0', '0', '1']);
    assert(!eq.error, eq.error);
    assert(eq.equivalent, `Outputs differ: [${eq.originalOutputs}] vs [${eq.convertedOutputs}]`);
  }));

  results.push(test('Equivalence: Moore→Mealy on "010"', () => {
    const { machine } = mooreToMealy(exampleMoore);
    const eq = checkEquivalence(exampleMoore, machine, ['0', '1', '0']);
    assert(!eq.error, eq.error);
    assert(eq.equivalent, `Outputs differ: [${eq.originalOutputs}] vs [${eq.convertedOutputs}]`);
  }));

  // 6. Empty input sequence
  results.push(test('Equivalence: empty input sequence', () => {
    const { machine } = mealyToMoore(exampleMealy);
    const eq = checkEquivalence(exampleMealy, machine, []);
    assert(!eq.error, eq.error);
    assert(eq.equivalent, 'Empty input should be equivalent');
  }));

  // 7. Tokenizer: single-char compact
  results.push(test('Tokenizer: compact single-char "0101"', () => {
    const { tokens, error } = tokenizeInput('0101', ['0', '1']);
    assert(!error, error);
    assertEqual(tokens, ['0', '1', '0', '1']);
  }));

  // 8. Tokenizer: multi-char whitespace-separated
  results.push(test('Tokenizer: multi-char "read write"', () => {
    const { tokens, error } = tokenizeInput('read write', ['read', 'write']);
    assert(!error, error);
    assertEqual(tokens, ['read', 'write']);
  }));

  // 9. Tokenizer: unknown symbol
  results.push(test('Tokenizer: unknown symbol rejected', () => {
    const { error } = tokenizeInput('012', ['0', '1']);
    assert(error !== null, 'Should have error for unknown symbol 2');
  }));

  // 10. Tokenizer: empty input
  results.push(test('Tokenizer: empty string', () => {
    const { tokens, error } = tokenizeInput('', ['0', '1']);
    assert(!error);
    assertEqual(tokens, []);
  }));

  // 11. Validation: missing transition rejected
  results.push(test('Validation: missing transition rejected', () => {
    const bad = {
      ...exampleMealy,
      transitions: exampleMealy.transitions.filter(
        (t) => !(t.state === 'A' && t.input === '0')
      ),
    };
    const errs = validateMealy(bad);
    assert(errs.length > 0, 'Should have validation errors');
    assert(errs.some((e) => e.includes("'A'") && e.includes("'0'")), 'Error should mention A and 0');
  }));

  // 12. Validation: duplicate transition rejected
  results.push(test('Validation: duplicate transition rejected', () => {
    const bad = {
      ...exampleMealy,
      transitions: [
        ...exampleMealy.transitions,
        { state: 'A', input: '0', nextState: 'C', output: '1' },
      ],
    };
    const errs = validateMealy(bad);
    assert(errs.some((e) => e.toLowerCase().includes('duplicate')), 'Should flag duplicate');
  }));

  // 13. Validation: invalid initial state
  results.push(test('Validation: invalid initial state rejected', () => {
    const bad = { ...exampleMealy, initialState: 'Z' };
    const errs = validateMealy(bad);
    assert(errs.some((e) => e.includes('Z')), 'Should flag invalid initial state');
  }));

  // 14. Validation: invalid destination state
  results.push(test('Validation: invalid destination state rejected', () => {
    const bad = {
      ...exampleMealy,
      transitions: exampleMealy.transitions.map((t, i) =>
        i === 0 ? { ...t, nextState: 'GHOST' } : t
      ),
    };
    const errs = validateMealy(bad);
    assert(errs.some((e) => e.includes('GHOST')), 'Should flag GHOST state');
  }));

  // 15. Validation: blank output rejected (Mealy)
  results.push(test('Validation: blank output symbol rejected', () => {
    const bad = { ...exampleMealy, outputAlphabet: ['0', ''] };
    const errs = validateMealy(bad);
    assert(errs.some((e) => e.toLowerCase().includes('empty')), 'Should flag empty output');
  }));

  // 16. Validation: Moore missing state output
  results.push(test('Validation: Moore missing state output rejected', () => {
    const bad = {
      ...exampleMoore,
      stateOutputs: { S0: '0', S1: '1' }, // S2 missing
    };
    const errs = validateMoore(bad);
    assert(errs.some((e) => e.includes('S2')), 'Should flag missing output for S2');
  }));

  // 17. Self-loop transitions
  results.push(test('Self-loop: Mealy→Moore self-loop preserved', () => {
    const selfMealy = {
      type: 'mealy',
      states: ['A'],
      inputAlphabet: ['0'],
      outputAlphabet: ['1'],
      initialState: 'A',
      transitions: [{ state: 'A', input: '0', nextState: 'A', output: '1' }],
    };
    const { machine } = mealyToMoore(selfMealy);
    assert(machine.states.length >= 2, 'Should have at least 2 states');
    const selfTrans = machine.transitions.filter((t) => t.state === t.nextState);
    assert(selfTrans.length > 0, 'Should have self-loop in converted machine');
  }));

  // 18. State-name collision prevention
  results.push(test('State-name collision prevention', () => {
    const collideMealy = {
      type: 'mealy',
      states: ['A', 'B_0'],
      inputAlphabet: ['0'],
      outputAlphabet: ['0'],
      initialState: 'A',
      transitions: [
        { state: 'A', input: '0', nextState: 'B_0', output: '0' },
        { state: 'B_0', input: '0', nextState: 'A', output: '0' },
      ],
    };
    const { machine } = mealyToMoore(collideMealy);
    const names = machine.states;
    const unique = new Set(names);
    assertEqual(names.length, unique.size, 'State names must be unique');
  }));

  // 19. Machine with one state
  results.push(test('Single-state Mealy→Moore', () => {
    const single = {
      type: 'mealy',
      states: ['A'],
      inputAlphabet: ['0', '1'],
      outputAlphabet: ['0'],
      initialState: 'A',
      transitions: [
        { state: 'A', input: '0', nextState: 'A', output: '0' },
        { state: 'A', input: '1', nextState: 'A', output: '0' },
      ],
    };
    const { machine } = mealyToMoore(single);
    assert(machine.type === 'moore');
    const eq = checkEquivalence(single, machine, ['0', '1', '0']);
    assert(eq.equivalent, 'Single-state machine should be equivalent');
  }));

  // 20. Multiple input symbols
  results.push(test('Multiple input symbols: Moore→Mealy equivalence', () => {
    const multi = {
      type: 'moore',
      states: ['X', 'Y', 'Z'],
      inputAlphabet: ['a', 'b', 'c'],
      outputAlphabet: ['0', '1'],
      initialState: 'X',
      stateOutputs: { X: '0', Y: '1', Z: '0' },
      transitions: [
        { state: 'X', input: 'a', nextState: 'Y' },
        { state: 'X', input: 'b', nextState: 'Z' },
        { state: 'X', input: 'c', nextState: 'X' },
        { state: 'Y', input: 'a', nextState: 'X' },
        { state: 'Y', input: 'b', nextState: 'Y' },
        { state: 'Y', input: 'c', nextState: 'Z' },
        { state: 'Z', input: 'a', nextState: 'Z' },
        { state: 'Z', input: 'b', nextState: 'X' },
        { state: 'Z', input: 'c', nextState: 'Y' },
      ],
    };
    const { machine } = mooreToMealy(multi);
    const eq = checkEquivalence(multi, machine, ['a', 'b', 'c', 'a']);
    assert(eq.equivalent, `Outputs differ: [${eq.originalOutputs}] vs [${eq.convertedOutputs}]`);
  }));

  // 21. Exhaustive sequences up to length 4 for exampleMealy
  results.push(test('Exhaustive Mealy→Moore equivalence (all sequences ≤4)', () => {
    const { machine } = mealyToMoore(exampleMealy);
    const alpha = ['0', '1'];
    const generate = (len) => {
      if (len === 0) return [[]];
      return generate(len - 1).flatMap((seq) => alpha.map((s) => [...seq, s]));
    };
    for (let l = 0; l <= 4; l++) {
      for (const seq of generate(l)) {
        const eq = checkEquivalence(exampleMealy, machine, seq);
        assert(!eq.error, eq.error);
        assert(eq.equivalent, `Sequence [${seq}] not equivalent`);
      }
    }
  }));

  // 22. Exhaustive sequences up to length 4 for exampleMoore
  results.push(test('Exhaustive Moore→Mealy equivalence (all sequences ≤4)', () => {
    const { machine } = mooreToMealy(exampleMoore);
    const alpha = ['0', '1'];
    const generate = (len) => {
      if (len === 0) return [[]];
      return generate(len - 1).flatMap((seq) => alpha.map((s) => [...seq, s]));
    };
    for (let l = 0; l <= 4; l++) {
      for (const seq of generate(l)) {
        const eq = checkEquivalence(exampleMoore, machine, seq);
        assert(!eq.error, eq.error);
        assert(eq.equivalent, `Sequence [${seq}] not equivalent`);
      }
    }
  }));

  // 23. Invalid JSON structure (missing type)
  results.push(test('Validation: missing type field', () => {
    const bad = { states: ['A'], inputAlphabet: ['0'], outputAlphabet: ['0'], initialState: 'A', transitions: [] };
    // validateMealy should catch missing transitions
    const errs = validateMealy(bad);
    assert(errs.length > 0, 'Should have errors');
  }));

  // 24. Multiple transitions between same pair
  results.push(test('Multiple transitions same pair: Mealy→Moore', () => {
    const m = {
      type: 'mealy',
      states: ['A', 'B'],
      inputAlphabet: ['0', '1'],
      outputAlphabet: ['0', '1'],
      initialState: 'A',
      transitions: [
        { state: 'A', input: '0', nextState: 'B', output: '0' },
        { state: 'A', input: '1', nextState: 'B', output: '1' },
        { state: 'B', input: '0', nextState: 'A', output: '0' },
        { state: 'B', input: '1', nextState: 'A', output: '1' },
      ],
    };
    const { machine } = mealyToMoore(m);
    assert(machine.type === 'moore');
    const eq = checkEquivalence(m, machine, ['0', '1', '0', '1']);
    assert(eq.equivalent, `Not equivalent: [${eq.originalOutputs}] vs [${eq.convertedOutputs}]`);
  }));

  // 25. Unreachable states do not generate extra Moore states
  results.push(test('Unreachable states: no unnecessary Moore states', () => {
    const m = {
      type: 'mealy',
      states: ['A', 'B', 'C'],
      inputAlphabet: ['0'],
      outputAlphabet: ['0', '1'],
      initialState: 'A',
      transitions: [
        { state: 'A', input: '0', nextState: 'B', output: '0' },
        { state: 'B', input: '0', nextState: 'A', output: '1' },
        { state: 'C', input: '0', nextState: 'A', output: '0' }, // C unreachable
      ],
    };
    const { machine } = mealyToMoore(m);
    // C is unreachable from A, so C_0 should NOT be in the converted machine
    assert(!machine.states.includes('C_0'), 'C_0 should not exist (unreachable)');
  }));

  // 26. Tokenizer: comma-separated single-char & multi-char inputs
  results.push(test('Tokenizer: comma-separated inputs', () => {
    const t1 = tokenizeInput('0, 1, 1, 0', ['0', '1']);
    assert(!t1.error, t1.error);
    assertEqual(t1.tokens, ['0', '1', '1', '0']);

    const t2 = tokenizeInput('read, write, read', ['read', 'write']);
    assert(!t2.error, t2.error);
    assertEqual(t2.tokens, ['read', 'write', 'read']);
  }));

  // 27. Mealy→Moore with NO state splitting required
  results.push(test('Mealy→Moore: no state splitting required + equivalence', () => {
    const noSplitMealy = {
      type: 'mealy',
      states: ['q0', 'q1'],
      inputAlphabet: ['0', '1'],
      outputAlphabet: ['a', 'b'],
      initialState: 'q0',
      transitions: [
        { state: 'q0', input: '0', nextState: 'q1', output: 'a' },
        { state: 'q0', input: '1', nextState: 'q0', output: 'b' },
        { state: 'q1', input: '0', nextState: 'q1', output: 'a' },
        { state: 'q1', input: '1', nextState: 'q0', output: 'b' },
      ],
    };
    const { finalMachine, steps } = buildConversionWalkthrough(noSplitMealy);
    const doneStep = steps[steps.length - 1];
    assert(doneStep.phase === 'done', 'Final step should be done');
    assertEqual(doneStep.summary.splitStates, [], 'No states should require splitting');
    const eq = checkEquivalence(noSplitMealy, finalMachine, ['0', '1', '0', '0', '1']);
    assert(eq.equivalent, `Outputs differ: [${eq.originalOutputs}] vs [${eq.convertedOutputs}]`);
  }));

  // 28. Walkthrough Mealy→Moore progressive state & transition construction
  results.push(test('Walkthrough Mealy→Moore: progressive building & splitting', () => {
    const { finalMachine, steps } = buildConversionWalkthrough(exampleMealy);
    assert(steps.length >= 5, 'Should have multiple walkthrough steps');
    assertEqual(steps[0].builtMachine.states, [], 'Overview step should have 0 built states');
    assertEqual(steps[1].builtMachine.states, ['A_START'], 'Step 2 should create A_START');
    assert(steps[1].builtMachine.stateOutputs['A_START'] === 'ε', 'Dummy start output should be ε');

    for (let i = 1; i < steps.length; i++) {
      assert(
        steps[i].builtMachine.states.length >= steps[i - 1].builtMachine.states.length,
        'Built states should be monotonic'
      );
      assert(
        steps[i].builtMachine.transitions.length >= steps[i - 1].builtMachine.transitions.length,
        'Built transitions should be monotonic'
      );
    }

    const last = steps[steps.length - 1];
    assertEqual([...last.builtMachine.states].sort(), [...finalMachine.states].sort(), 'Final walkthrough states must match mealyToMoore');
    finalMachine.states.forEach((s) => {
      assertEqual(
        last.builtMachine.stateOutputs[s],
        finalMachine.stateOutputs[s],
        `Output mismatch for state ${s}`
      );
    });
    assertEqual(last.builtMachine.transitions, finalMachine.transitions, 'Final walkthrough transitions must match');
    assertEqual(last.builtMachine.initialState, finalMachine.initialState, 'Final walkthrough initialState must match');
    assert(last.summary.splitStates.some((s) => s.state === 'B'), 'State B should be marked split');
  }));

  // 29. Walkthrough Moore→Mealy progressive construction
  results.push(test('Walkthrough Moore→Mealy: progressive transition output assignment', () => {
    const { finalMachine, steps } = buildConversionWalkthrough(exampleMoore);
    assertEqual(steps[0].builtMachine.states, [], 'Overview starts empty');
    assertEqual(steps[1].builtMachine.states, exampleMoore.states, 'Init step preserves all states');
    assertEqual(steps[1].builtMachine.transitions, [], 'Init step has 0 transitions yet');
    const last = steps[steps.length - 1];
    assertEqual(last.builtMachine, finalMachine, 'Final walkthrough machine must match mooreToMealy');
    assertEqual(last.summary.origStateCount, last.summary.convStateCount, 'State counts should match');
  }));

  // 30. Single-state Moore→Mealy with self-loops + simulation equivalence
  results.push(test('Single-state Moore→Mealy with self-loops', () => {
    const singleMoore = {
      type: 'moore',
      states: ['S'],
      inputAlphabet: ['0', '1'],
      outputAlphabet: ['1'],
      initialState: 'S',
      stateOutputs: { S: '1' },
      transitions: [
        { state: 'S', input: '0', nextState: 'S' },
        { state: 'S', input: '1', nextState: 'S' },
      ],
    };
    const { finalMachine, steps } = buildConversionWalkthrough(singleMoore);
    assert(steps[steps.length - 1].phase === 'done');
    const eq = checkEquivalence(singleMoore, finalMachine, ['0', '1', '1', '0']);
    assert(eq.equivalent, 'Single-state Moore→Mealy should be equivalent');
  }));

  // 31. Simulation trace alignment (excluding Moore initial output)
  results.push(test('Simulation: Moore initial output excluded & traces align', () => {
    const { machine: convMoore } = mealyToMoore(exampleMealy);
    const seq = ['0', '1', '1', '0', '1', '0'];
    const sOrig = simulateMealy(exampleMealy, seq);
    const sConv = simulateMoore(convMoore, seq);
    assert(sOrig.trace[0].output === null, 'Mealy initial trace output is null');
    assert(sConv.trace[0].output === 'ε', 'Converted Moore initial trace output is ε');
    assertEqual(sOrig.outputs, sConv.outputs, 'Outputs after each symbol must match');
  }));

  return results;
}
