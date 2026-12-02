// ─────────────────────────────────────────────
//  Core conversion & simulation algorithms
// ─────────────────────────────────────────────

/**
 * Convert a Mealy machine to an equivalent Moore machine.
 *
 * Algorithm:
 *  1. Create a dummy initial state  q0_START  with output ε.
 *  2. For every (state, input) → (dest, output) in the Mealy table,
 *     create a Moore state  dest_output  (if not already created).
 *  3. Wire transitions so that the Moore machine mirrors the Mealy machine.
 *
 * @param {Object} mealy  – validated Mealy machine descriptor
 * @returns {{ machine, steps }}
 */
export function mealyToMoore(mealy) {
  const steps = [];
  const { states, inputAlphabet, transitions, initialState } = mealy;

  // ── Step 1: collect all (dest, output) pairs that are actually used ──
  // Map: originalStateName → Set of output symbols that arrive at it
  const destOutputMap = {}; // { stateName: Set<output> }
  states.forEach((s) => (destOutputMap[s] = new Set()));

  transitions.forEach((t) => {
    destOutputMap[t.nextState].add(t.output);
  });

  steps.push({
    type: 'info',
    message:
      'Analysing Mealy transitions to determine required Moore states…',
    highlight: [],
  });

  // ── Step 2: build Moore state names ──
  // Initial dummy state
  const initMooreName = `${initialState}_START`;

  // For each (dest, output) pair create a unique Moore state name.
  // Collision-safe: if dest_output already exists as an original state name,
  // append a numeric suffix.
  const usedNames = new Set([initMooreName]);
  states.forEach((s) => usedNames.add(s));

  // mooreStateKey: "origState::output" → mooreName
  const mooreStateKey = {}; // "B::0" → "B_0"

  const safeName = (base) => {
    if (!usedNames.has(base)) {
      usedNames.add(base);
      return base;
    }
    let i = 2;
    while (usedNames.has(`${base}_${i}`)) i++;
    const n = `${base}_${i}`;
    usedNames.add(n);
    return n;
  };

  // Determine which (dest, output) pairs are reachable via BFS
  // starting from the initial state.
  const reachablePairs = new Set(); // "origState::output"

  // BFS queue holds original Mealy state names
  const visited = new Set([initialState]);
  const queue = [initialState];

  while (queue.length) {
    const cur = queue.shift();
    const outgoing = transitions.filter((t) => t.state === cur);
    outgoing.forEach((t) => {
      const key = `${t.nextState}::${t.output}`;
      reachablePairs.add(key);
      if (!visited.has(t.nextState)) {
        visited.add(t.nextState);
        queue.push(t.nextState);
      }
    });
  }

  // Create Moore state names only for reachable pairs
  reachablePairs.forEach((key) => {
    const [orig, out] = key.split('::');
    const base = `${orig}_${out}`;
    mooreStateKey[key] = safeName(base);
  });

  steps.push({
    type: 'states',
    message: `Creating Moore states. Initial dummy state: ${initMooreName} (output ε). ` +
      `Additional states: ${Object.values(mooreStateKey).join(', ')}.`,
    highlight: [initMooreName],
  });

  // ── Step 3: build Moore states list ──
  const mooreStates = [initMooreName];
  const mooreOutputMap = { [initMooreName]: 'ε' };

  reachablePairs.forEach((key) => {
    const [, out] = key.split('::');
    const mName = mooreStateKey[key];
    mooreStates.push(mName);
    mooreOutputMap[mName] = out;
  });

  // ── Step 4: build Moore transitions ──
  // From initMooreName: follow the Mealy transitions of the original initial state.
  const mooreTransitions = [];

  const getMooreName = (origState, output) => {
    const key = `${origState}::${output}`;
    return mooreStateKey[key];
  };

  // Transitions out of the initial dummy state mirror the initial Mealy state
  inputAlphabet.forEach((sym) => {
    const t = transitions.find(
      (x) => x.state === initialState && x.input === sym
    );
    if (t) {
      const dest = getMooreName(t.nextState, t.output);
      if (dest) {
        mooreTransitions.push({
          state: initMooreName,
          input: sym,
          nextState: dest,
        });
        steps.push({
          type: 'transition',
          message: `From ${initMooreName} on '${sym}': Mealy goes to ${t.nextState} with output '${t.output}' → Moore goes to ${dest}.`,
          highlight: [initMooreName, dest],
        });
      }
    }
  });

  // Transitions out of every other Moore state
  reachablePairs.forEach((key) => {
    const [orig] = key.split('::');
    const mooreSrc = mooreStateKey[key];

    inputAlphabet.forEach((sym) => {
      const t = transitions.find((x) => x.state === orig && x.input === sym);
      if (t) {
        const dest = getMooreName(t.nextState, t.output);
        if (dest) {
          mooreTransitions.push({
            state: mooreSrc,
            input: sym,
            nextState: dest,
          });
          steps.push({
            type: 'transition',
            message: `From ${mooreSrc} (original: ${orig}) on '${sym}': Mealy goes to ${t.nextState} with output '${t.output}' → Moore goes to ${dest}.`,
            highlight: [mooreSrc, dest],
          });
        }
      }
    });
  });

  steps.push({
    type: 'done',
    message: 'Mealy → Moore conversion complete.',
    highlight: [],
  });

  const mooreMachine = {
    type: 'moore',
    states: mooreStates,
    inputAlphabet,
    outputAlphabet: mealy.outputAlphabet,
    transitions: mooreTransitions,
    stateOutputs: mooreOutputMap,
    initialState: initMooreName,
  };

  return { machine: mooreMachine, steps };
}

/**
 * Convert a Moore machine to an equivalent Mealy machine.
 *
 * For each Moore transition  q --a--> p,
 * the Mealy output is  g(p)  (the output of the destination state).
 *
 * @param {Object} moore  – validated Moore machine descriptor
 * @returns {{ machine, steps }}
 */
export function mooreToMealy(moore) {
  const steps = [];
  const { states, inputAlphabet, transitions, stateOutputs, initialState } =
    moore;

  steps.push({
    type: 'info',
    message:
      'Converting Moore → Mealy: each transition output = output of destination state.',
    highlight: [],
  });

  const mealyTransitions = transitions.map((t) => {
    const output = stateOutputs[t.nextState];
    steps.push({
      type: 'transition',
      message: `Transition ${t.state} --${t.input}--> ${t.nextState}: output of ${t.nextState} is '${output}' → Mealy transition ${t.state} --${t.input}/${output}--> ${t.nextState}.`,
      highlight: [t.state, t.nextState],
    });
    return { state: t.state, input: t.input, nextState: t.nextState, output };
  });

  steps.push({
    type: 'done',
    message: 'Moore → Mealy conversion complete.',
    highlight: [],
  });

  const mealyMachine = {
    type: 'mealy',
    states,
    inputAlphabet,
    outputAlphabet: moore.outputAlphabet,
    transitions: mealyTransitions,
    initialState,
  };

  return { machine: mealyMachine, steps };
}

// ─────────────────────────────────────────────
//  Simulation
// ─────────────────────────────────────────────

/**
 * Simulate a Mealy machine on an input sequence.
 * Returns the sequence of outputs (one per input symbol).
 */
export function simulateMealy(machine, inputSeq) {
  let current = machine.initialState;
  const trace = [{ state: current, input: null, output: null }];

  for (const sym of inputSeq) {
    const t = machine.transitions.find(
      (x) => x.state === current && x.input === sym
    );
    if (!t) return { error: `No transition from '${current}' on '${sym}'`, trace };
    trace.push({ state: t.nextState, input: sym, output: t.output });
    current = t.nextState;
  }

  return { trace, outputs: trace.slice(1).map((x) => x.output) };
}

/**
 * Simulate a Moore machine on an input sequence.
 * Returns the sequence of outputs (one per input symbol, i.e. output of destination state).
 * The initial state's output is excluded from the comparison sequence.
 */
export function simulateMoore(machine, inputSeq) {
  let current = machine.initialState;
  const trace = [{ state: current, input: null, output: machine.stateOutputs[current] }];

  for (const sym of inputSeq) {
    const t = machine.transitions.find(
      (x) => x.state === current && x.input === sym
    );
    if (!t) return { error: `No transition from '${current}' on '${sym}'`, trace };
    const output = machine.stateOutputs[t.nextState];
    trace.push({ state: t.nextState, input: sym, output });
    current = t.nextState;
  }

  // Exclude initial state output; outputs are those produced after consuming each symbol
  return { trace, outputs: trace.slice(1).map((x) => x.output) };
}

// ─────────────────────────────────────────────
//  Equivalence checker
// ─────────────────────────────────────────────

/**
 * Check output equivalence between original and converted machine
 * for a given input sequence.
 *
 * @param {Object} original   – original machine (Mealy or Moore)
 * @param {Object} converted  – converted machine
 * @param {string[]} inputSeq – tokenised input symbols
 * @returns {{ equivalent, originalOutputs, convertedOutputs, firstDiff }}
 */
export function checkEquivalence(original, converted, inputSeq) {
  const simOrig =
    original.type === 'mealy'
      ? simulateMealy(original, inputSeq)
      : simulateMoore(original, inputSeq);

  const simConv =
    converted.type === 'mealy'
      ? simulateMealy(converted, inputSeq)
      : simulateMoore(converted, inputSeq);

  if (simOrig.error) return { error: `Original: ${simOrig.error}` };
  if (simConv.error) return { error: `Converted: ${simConv.error}` };

  const origOut = simOrig.outputs;
  const convOut = simConv.outputs;

  // For Moore converted from Mealy, skip the ε output of the dummy initial state
  // (already excluded by simulateMoore's slice(1))

  let firstDiff = -1;
  const len = Math.max(origOut.length, convOut.length);
  for (let i = 0; i < len; i++) {
    if (origOut[i] !== convOut[i]) {
      firstDiff = i;
      break;
    }
  }

  return {
    equivalent: firstDiff === -1,
    originalOutputs: origOut,
    convertedOutputs: convOut,
    firstDiff,
  };
}

// ─────────────────────────────────────────────
//  Input tokenizer
// ─────────────────────────────────────────────

/**
 * Tokenize an input string into symbols.
 *
 * - Single-char alphabet: compact "0101" → ["0","1","0","1"]
 * - Multi-char alphabet: whitespace-separated "read write" → ["read","write"]
 * - Unknown symbols are flagged.
 */
export function tokenizeInput(raw, alphabet) {
  if (!raw || raw.trim() === '') return { tokens: [], error: null };

  const isMultiChar = alphabet.some((s) => s.length > 1);
  const commaIsSymbol = alphabet.includes(',');

  let tokens;
  if (isMultiChar) {
    const sep = commaIsSymbol ? /\s+/ : /[\s,]+/;
    tokens = raw
      .trim()
      .split(sep)
      .filter((t) => t !== '');
  } else {
    const sep = commaIsSymbol ? /\s+/ : /[\s,]+/;
    tokens = raw
      .trim()
      .split(sep)
      .flatMap((chunk) => chunk.split(''))
      .filter((c) => c !== '');
  }

  const unknown = tokens.filter((t) => !alphabet.includes(t));
  if (unknown.length > 0) {
    return {
      tokens,
      error: `Unknown input symbol(s): ${[...new Set(unknown)].join(', ')}`,
    };
  }

  return { tokens, error: null };
}

// ─────────────────────────────────────────────
//  Validation
// ─────────────────────────────────────────────

export function validateMealy(machine) {
  const errors = [];
  const { states, inputAlphabet, outputAlphabet, transitions, initialState } =
    machine;

  if (!states || states.length === 0) errors.push('No states defined.');
  if (!inputAlphabet || inputAlphabet.length === 0)
    errors.push('No input alphabet defined.');
  if (!outputAlphabet || outputAlphabet.length === 0)
    errors.push('No output alphabet defined.');
  if (!initialState) errors.push('No initial state defined.');

  if (errors.length) return errors;

  // Duplicate state names
  const stateSet = new Set();
  states.forEach((s) => {
    if (!s || s.trim() === '') errors.push('State name cannot be empty.');
    else if (stateSet.has(s)) errors.push(`Duplicate state name: '${s}'.`);
    else stateSet.add(s);
  });

  // Duplicate input symbols
  const inputSet = new Set();
  inputAlphabet.forEach((sym) => {
    if (!sym || sym.trim() === '')
      errors.push('Input symbol cannot be empty.');
    else if (inputSet.has(sym))
      errors.push(`Duplicate input symbol: '${sym}'.`);
    else inputSet.add(sym);
  });

  // Duplicate output symbols
  const outputSet = new Set();
  outputAlphabet.forEach((sym) => {
    if (!sym || sym.trim() === '')
      errors.push('Output symbol cannot be empty.');
    else if (outputSet.has(sym))
      errors.push(`Duplicate output symbol: '${sym}'.`);
    else outputSet.add(sym);
  });

  if (!stateSet.has(initialState))
    errors.push(`Initial state '${initialState}' is not in the states list.`);

  // Transition checks
  const transKey = new Set();
  transitions.forEach((t, i) => {
    const prefix = `Transition #${i + 1}`;
    if (!stateSet.has(t.state))
      errors.push(`${prefix}: unknown source state '${t.state}'.`);
    if (!inputSet.has(t.input))
      errors.push(`${prefix}: unknown input symbol '${t.input}'.`);
    if (!stateSet.has(t.nextState))
      errors.push(`${prefix}: unknown destination state '${t.nextState}'.`);
    if (!outputSet.has(t.output))
      errors.push(`${prefix}: unknown output symbol '${t.output}'.`);

    const key = `${t.state}::${t.input}`;
    if (transKey.has(key))
      errors.push(
        `Duplicate transition for state '${t.state}' on input '${t.input}'.`
      );
    else transKey.add(key);
  });

  // Completeness: every state must have a transition for every input symbol
  states.forEach((s) => {
    inputAlphabet.forEach((sym) => {
      if (!transitions.find((t) => t.state === s && t.input === sym))
        errors.push(`Missing transition for state '${s}' on input '${sym}'.`);
    });
  });

  return errors;
}

export function validateMoore(machine) {
  const errors = [];
  const {
    states,
    inputAlphabet,
    outputAlphabet,
    transitions,
    stateOutputs,
    initialState,
  } = machine;

  if (!states || states.length === 0) errors.push('No states defined.');
  if (!inputAlphabet || inputAlphabet.length === 0)
    errors.push('No input alphabet defined.');
  if (!outputAlphabet || outputAlphabet.length === 0)
    errors.push('No output alphabet defined.');
  if (!initialState) errors.push('No initial state defined.');
  if (!stateOutputs) errors.push('No state outputs defined.');

  if (errors.length) return errors;

  const stateSet = new Set();
  states.forEach((s) => {
    if (!s || s.trim() === '') errors.push('State name cannot be empty.');
    else if (stateSet.has(s)) errors.push(`Duplicate state name: '${s}'.`);
    else stateSet.add(s);
  });

  const inputSet = new Set();
  inputAlphabet.forEach((sym) => {
    if (!sym || sym.trim() === '')
      errors.push('Input symbol cannot be empty.');
    else if (inputSet.has(sym))
      errors.push(`Duplicate input symbol: '${sym}'.`);
    else inputSet.add(sym);
  });

  const outputSet = new Set();
  outputAlphabet.forEach((sym) => {
    if (!sym || sym.trim() === '')
      errors.push('Output symbol cannot be empty.');
    else if (outputSet.has(sym))
      errors.push(`Duplicate output symbol: '${sym}'.`);
    else outputSet.add(sym);
  });

  if (!stateSet.has(initialState))
    errors.push(`Initial state '${initialState}' is not in the states list.`);

  // State outputs
  states.forEach((s) => {
    if (stateOutputs[s] === undefined || stateOutputs[s] === '')
      errors.push(`Missing output for state '${s}'.`);
    else if (!outputSet.has(stateOutputs[s]))
      errors.push(
        `Output '${stateOutputs[s]}' for state '${s}' is not in the output alphabet.`
      );
  });

  // Transition checks
  const transKey = new Set();
  transitions.forEach((t, i) => {
    const prefix = `Transition #${i + 1}`;
    if (!stateSet.has(t.state))
      errors.push(`${prefix}: unknown source state '${t.state}'.`);
    if (!inputSet.has(t.input))
      errors.push(`${prefix}: unknown input symbol '${t.input}'.`);
    if (!stateSet.has(t.nextState))
      errors.push(`${prefix}: unknown destination state '${t.nextState}'.`);

    const key = `${t.state}::${t.input}`;
    if (transKey.has(key))
      errors.push(
        `Duplicate transition for state '${t.state}' on input '${t.input}'.`
      );
    else transKey.add(key);
  });

  // Completeness
  states.forEach((s) => {
    inputAlphabet.forEach((sym) => {
      if (!transitions.find((t) => t.state === s && t.input === sym))
        errors.push(`Missing transition for state '${s}' on input '${sym}'.`);
    });
  });

  return errors;
}

// ─────────────────────────────────────────────
//  Guided Conversion Walkthrough Builder
// ─────────────────────────────────────────────

function cloneBuiltMachine(m) {
  return {
    type: m.type,
    states: [...m.states],
    inputAlphabet: [...m.inputAlphabet],
    outputAlphabet: [...m.outputAlphabet],
    transitions: m.transitions.map((t) => ({ ...t })),
    ...(m.stateOutputs ? { stateOutputs: { ...m.stateOutputs } } : {}),
    initialState: m.initialState,
  };
}

function buildMealyToMooreWalkthrough(mealy) {
  const { machine: finalMachine } = mealyToMoore(mealy);
  const { states, inputAlphabet, outputAlphabet, transitions, initialState } = mealy;
  const initMooreName = finalMachine.initialState;

  // Determine reachable original states via BFS (mirrors mealyToMoore)
  const reachableOrig = new Set([initialState]);
  const reachablePairKeys = new Set();
  const queue = [initialState];
  while (queue.length) {
    const cur = queue.shift();
    transitions
      .filter((t) => t.state === cur)
      .forEach((t) => {
        reachablePairKeys.add(`${t.nextState}::${t.output}`);
        if (!reachableOrig.has(t.nextState)) {
          reachableOrig.add(t.nextState);
          queue.push(t.nextState);
        }
      });
  }

  const unreachableStates = states.filter((s) => !reachableOrig.has(s));

  // Reconstruct exact key -> Moore state name mapping from finalMachine.states
  // mealyToMoore iterates reachablePairKeys in insertion order and pushes to finalMachine.states after initMooreName
  const keyToMoore = {};
  const pairOrder = [...reachablePairKeys];
  pairOrder.forEach((key, idx) => {
    keyToMoore[key] = finalMachine.states[idx + 1];
  });

  // Group created Moore states by original state (in mealy.states order)
  const copiesByOrig = {};
  states.forEach((s) => (copiesByOrig[s] = []));
  pairOrder.forEach((key) => {
    const [orig, out] = key.split('::');
    if (copiesByOrig[orig]) {
      copiesByOrig[orig].push({ key, mName: keyToMoore[key], out });
    }
  });

  // Collect reachable incoming transitions per original state
  const incomingByOrig = {};
  states.forEach((s) => (incomingByOrig[s] = []));
  transitions.forEach((t) => {
    if (reachableOrig.has(t.state) && incomingByOrig[t.nextState]) {
      incomingByOrig[t.nextState].push(t);
    }
  });

  const splitStates = states
    .filter((s) => copiesByOrig[s].length > 1)
    .map((s) => ({ state: s, copies: copiesByOrig[s].map((c) => c.mName) }));

  const built = {
    type: 'moore',
    states: [],
    inputAlphabet: [...inputAlphabet],
    outputAlphabet: [...outputAlphabet],
    transitions: [],
    stateOutputs: {},
    initialState: '',
  };

  const steps = [];
  const pushStep = (step) => {
    steps.push({
      index: steps.length,
      ...step,
      builtMachine: cloneBuiltMachine(built),
    });
  };

  // Step 1: Overview
  const analysisSummary = states
    .filter((s) => reachableOrig.has(s))
    .map((s) => {
      const outs = [...new Set(incomingByOrig[s].map((t) => t.output))];
      return outs.length
        ? `${s} receives {${outs.join(', ')}}`
        : `${s} has no incoming transitions`;
    })
    .join('; ');

  pushStep({
    phase: 'overview',
    title: 'Analyze Mealy Machine & Incoming Outputs',
    operation: 'Inspect incoming transitions and output values for every reachable state',
    why: 'In a Mealy machine, outputs belong to transitions. In a Moore machine, each state must emit one fixed output. Any state reached with multiple distinct outputs must be split into separate copies.',
    considered:
      analysisSummary +
      (unreachableStates.length
        ? ` (Unreachable states skipped: ${unreachableStates.join(', ')})`
        : ''),
    change: 'No states or transitions added to the converted Moore machine yet.',
    math: 'For each reachable state p, collect S(p) = { λ(q, a) | δ(q, a) = p } and create copy p_y for each y ∈ S(p).',
    origHighlight: { states: [], transitions: [], dimUnrelated: false },
    convHighlight: { states: [], transitions: [], dimUnrelated: false },
    tableHighlight: { rows: [], inputCol: null },
  });

  // Step 2: Initial dummy state
  built.states.push(initMooreName);
  built.stateOutputs[initMooreName] = 'ε';
  built.initialState = initMooreName;

  pushStep({
    phase: 'init',
    title: `Create Start State ${initMooreName}`,
    operation: `Create dedicated Moore start state ${initMooreName} with neutral output ε`,
    why: 'A Moore machine emits an output immediately upon entering its start state before reading any input. Because a Mealy machine produces no output before the first input, we add a dummy start state with output ε.',
    considered: `Original start state ${initialState}`,
    change: `Added state ${initMooreName} (output ε) and marked it as the converted start state.`,
    math: `q'₀ = ${initMooreName}, λ'(${initMooreName}) = ε (excluded when comparing output sequences)`,
    origHighlight: { states: [initialState], transitions: [], dimUnrelated: true },
    convHighlight: { states: [initMooreName], transitions: [], dimUnrelated: false },
    tableHighlight: { rows: [initMooreName], inputCol: null },
  });

  // Step 3..k: Create Moore state copies per original reachable state
  states.forEach((orig) => {
    const copies = copiesByOrig[orig];
    if (!copies || copies.length === 0) return;

    const incoming = incomingByOrig[orig];
    const isSplit = copies.length > 1;
    const distinctOuts = [...new Set(copies.map((c) => c.out))];

    copies.forEach((c) => {
      built.states.push(c.mName);
      built.stateOutputs[c.mName] = c.out;
    });

    const incomingDesc = incoming
      .map((t) => `${t.state} --${t.input}/${t.output}--> ${t.nextState}`)
      .join(', ');

    pushStep({
      phase: 'states',
      title: isSplit
        ? `Split State ${orig} → ${copies.map((c) => c.mName).join(', ')}`
        : `Create Moore State ${copies[0].mName}`,
      operation: isSplit
        ? `Split original state ${orig} into ${copies.length} Moore copies`
        : `Create single Moore state ${copies[0].mName} for original state ${orig}`,
      why: isSplit
        ? `State ${orig} receives multiple distinct outputs (${distinctOuts.join(', ')}) on incoming transitions. Since a Moore state has only one fixed output, ${orig} must be split into one copy per distinct incoming output.`
        : `All reachable incoming transitions to ${orig} emit the single output '${distinctOuts[0]}', so ${orig} does not need splitting.`,
      considered: `Original state ${orig} with incoming transitions: ${incomingDesc}`,
      change: `Created ${copies.map((c) => `${c.mName} (output '${c.out}')`).join(', ')}.`,
      math: copies.map((c) => `λ'(${c.mName}) = '${c.out}'`).join('  |  '),
      origHighlight: {
        states: [orig],
        transitions: incoming.map((t) => ({ from: t.state, to: t.nextState, input: t.input })),
        dimUnrelated: true,
      },
      convHighlight: {
        states: copies.map((c) => c.mName),
        transitions: [],
        dimUnrelated: true,
      },
      tableHighlight: {
        rows: copies.map((c) => c.mName),
        inputCol: null,
      },
    });
  });

  // Wire transitions in exact same order as mealyToMoore
  const wireSourceTransitions = (mooreSrc, origSrc, isDummy) => {
    inputAlphabet.forEach((sym) => {
      const t = transitions.find((x) => x.state === origSrc && x.input === sym);
      if (!t) return;
      const dest = keyToMoore[`${t.nextState}::${t.output}`];
      if (!dest) return;

      built.transitions.push({ state: mooreSrc, input: sym, nextState: dest });

      pushStep({
        phase: 'transition',
        title: `Wire ${mooreSrc} --${sym}--> ${dest}`,
        operation: `Connect outgoing transition from ${mooreSrc} on input '${sym}'`,
        why: isDummy
          ? `From start state ${initMooreName}, the Moore machine must mirror the outgoing behavior of original start state ${origSrc} on input '${sym}'.`
          : `State ${mooreSrc} represents original state ${origSrc}, so on input '${sym}' it transitions to the Moore copy of ${t.nextState} associated with Mealy output '${t.output}'.`,
        considered: `Original transition ${origSrc} --${sym}/${t.output}--> ${t.nextState}`,
        change: `Added Moore transition ${mooreSrc} --${sym}--> ${dest} (where λ'(${dest}) = '${t.output}').`,
        math: `δ'(${mooreSrc}, '${sym}') = (${t.nextState}, '${t.output}') = ${dest}`,
        origHighlight: {
          states: [origSrc, t.nextState],
          transitions: [{ from: origSrc, to: t.nextState, input: sym }],
          dimUnrelated: true,
        },
        convHighlight: {
          states: [mooreSrc, dest],
          transitions: [{ from: mooreSrc, to: dest, input: sym }],
          dimUnrelated: true,
        },
        tableHighlight: {
          rows: [mooreSrc],
          inputCol: sym,
        },
      });
    });
  };

  wireSourceTransitions(initMooreName, initialState, true);
  pairOrder.forEach((key) => {
    const [orig] = key.split('::');
    wireSourceTransitions(keyToMoore[key], orig, false);
  });

  // Final completion step
  const splitNote = splitStates.length
    ? `States split: ${splitStates.map((s) => `${s.state} → (${s.copies.join(', ')})`).join('; ')}.`
    : 'No original states required splitting.';

  pushStep({
    phase: 'done',
    title: 'Mealy → Moore Conversion Complete',
    operation: 'Conversion completed and verified',
    why: `All reachable Moore copies and transitions are in place. ${splitNote} Remember that the initial state ${initMooreName}'s ε output is excluded when comparing output sequences.`,
    considered: `Original: ${states.length} state(s) → Converted: ${finalMachine.states.length} state(s)`,
    change: 'Converted Moore machine and transition table are complete. Open Section 6 (Simulator) to verify equivalence on input strings.',
    math: 'For every input sequence w, Moore output sequence (excluding initial ε) equals Mealy output sequence.',
    origHighlight: { states: [], transitions: [], dimUnrelated: false },
    convHighlight: { states: [], transitions: [], dimUnrelated: false },
    tableHighlight: { rows: [], inputCol: null },
    summary: {
      direction: 'Mealy → Moore',
      origStateCount: states.length,
      convStateCount: finalMachine.states.length,
      splitStates,
      unreachableStates,
      initStateName: initMooreName,
      initOutput: 'ε',
    },
  });

  return { finalMachine, steps };
}

function buildMooreToMealyWalkthrough(moore) {
  const { machine: finalMachine } = mooreToMealy(moore);
  const { states, inputAlphabet, outputAlphabet, transitions, stateOutputs, initialState } = moore;

  const built = {
    type: 'mealy',
    states: [],
    inputAlphabet: [...inputAlphabet],
    outputAlphabet: [...outputAlphabet],
    transitions: [],
    initialState: '',
  };

  const steps = [];
  const pushStep = (step) => {
    steps.push({
      index: steps.length,
      ...step,
      builtMachine: cloneBuiltMachine(built),
    });
  };

  // Step 1: Overview
  pushStep({
    phase: 'overview',
    title: 'Analyze Moore Machine Structure',
    operation: 'Inspect Moore states, state outputs λ(p), and transitions δ(q, a)',
    why: 'In a Moore machine, outputs sit inside destination states. To convert to a Mealy machine, we keep the same states and transition targets, and move each destination state’s output onto the incoming transition.',
    considered: `${states.length} state(s), ${transitions.length} transition(s), initial state ${initialState} (output '${stateOutputs[initialState]}')`,
    change: 'No states or transitions added to the converted Mealy machine yet.',
    math: "Q' = Q,  q'₀ = q₀,  δ'(q, a) = δ(q, a),  λ'(q, a) = λ(δ(q, a))",
    origHighlight: { states: [], transitions: [], dimUnrelated: false },
    convHighlight: { states: [], transitions: [], dimUnrelated: false },
    tableHighlight: { rows: [], inputCol: null },
  });

  // Step 2: Copy states and initial state
  built.states = [...states];
  built.initialState = initialState;

  pushStep({
    phase: 'init',
    title: 'Preserve States & Start State',
    operation: `Copy all ${states.length} state(s) and preserve start state ${initialState}`,
    why: 'Moore → Mealy conversion never introduces output ambiguity on states, so no state splitting or dummy start state is needed.',
    considered: `State set Q = { ${states.join(', ')} }, initial state q₀ = ${initialState}`,
    change: `Added states ${states.join(', ')} with start state ${initialState}.`,
    math: `Q' = { ${states.join(', ')} },  q'₀ = ${initialState}`,
    origHighlight: { states: [...states], transitions: [], dimUnrelated: false },
    convHighlight: { states: [...states], transitions: [], dimUnrelated: false },
    tableHighlight: { rows: [], inputCol: null },
  });

  // Step 3..N: Assign output to each transition
  transitions.forEach((t) => {
    const out = stateOutputs[t.nextState];
    built.transitions.push({
      state: t.state,
      input: t.input,
      nextState: t.nextState,
      output: out,
    });

    pushStep({
      phase: 'transition',
      title: `Convert ${t.state} --${t.input}--> ${t.nextState} (out: '${out}')`,
      operation: `Assign destination state ${t.nextState}'s output '${out}' to transition on '${t.input}'`,
      why: `When the Moore machine transitions from ${t.state} to ${t.nextState} on '${t.input}', it outputs λ(${t.nextState}) = '${out}'. The Mealy machine emits '${out}' directly on this transition.`,
      considered: `Moore transition ${t.state} --${t.input}--> ${t.nextState} with λ(${t.nextState}) = '${out}'`,
      change: `Added Mealy transition ${t.state} --${t.input}/${out}--> ${t.nextState}.`,
      math: `λ'(${t.state}, '${t.input}') = λ(δ(${t.state}, '${t.input}')) = λ(${t.nextState}) = '${out}'`,
      origHighlight: {
        states: [t.state, t.nextState],
        transitions: [{ from: t.state, to: t.nextState, input: t.input }],
        dimUnrelated: true,
      },
      convHighlight: {
        states: [t.state, t.nextState],
        transitions: [{ from: t.state, to: t.nextState, input: t.input }],
        dimUnrelated: true,
      },
      tableHighlight: {
        rows: [t.state],
        inputCol: t.input,
      },
    });
  });

  // Completion step
  pushStep({
    phase: 'done',
    title: 'Moore → Mealy Conversion Complete',
    operation: 'Conversion completed and verified',
    why: `All ${finalMachine.transitions.length} transitions now carry the destination state’s output. Note that the original Moore machine’s initial output '${stateOutputs[initialState]}' (before reading any input) is excluded when comparing sequences.`,
    considered: `Original: ${states.length} state(s) → Converted: ${finalMachine.states.length} state(s)`,
    change: 'Converted Mealy machine and transition table are complete. Open Section 6 (Simulator) to verify equivalence on input strings.',
    math: "λ'(q, a) = λ(δ(q, a)) holds for all (q, a) ∈ Q × Σ.",
    origHighlight: { states: [], transitions: [], dimUnrelated: false },
    convHighlight: { states: [], transitions: [], dimUnrelated: false },
    tableHighlight: { rows: [], inputCol: null },
    summary: {
      direction: 'Moore → Mealy',
      origStateCount: states.length,
      convStateCount: finalMachine.states.length,
      splitStates: [],
      unreachableStates: [],
      initStateName: initialState,
      initOutput: stateOutputs[initialState],
    },
  });

  return { finalMachine, steps };
}

/**
 * Build a deterministic, step-by-step conversion walkthrough for Section 5.
 * Every step contains full machine snapshots and highlight descriptors for
 * both Original and Converted (building) diagrams + Converted Table So Far.
 */
export function buildConversionWalkthrough(machine) {
  if (!machine) return { finalMachine: null, steps: [] };
  return machine.type === 'mealy'
    ? buildMealyToMooreWalkthrough(machine)
    : buildMooreToMealyWalkthrough(machine);
}
