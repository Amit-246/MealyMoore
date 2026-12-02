// ─────────────────────────────────────────────
//  Example machines
// ─────────────────────────────────────────────

export const exampleMealy = {
  type: 'mealy',
  states: ['A', 'B', 'C'],
  inputAlphabet: ['0', '1'],
  outputAlphabet: ['0', '1'],
  initialState: 'A',
  transitions: [
    { state: 'A', input: '0', nextState: 'B', output: '0' },
    { state: 'A', input: '1', nextState: 'B', output: '1' },
    { state: 'B', input: '0', nextState: 'C', output: '0' },
    { state: 'B', input: '1', nextState: 'A', output: '1' },
    { state: 'C', input: '0', nextState: 'B', output: '0' },
    { state: 'C', input: '1', nextState: 'A', output: '0' },
  ],
};

export const exampleMoore = {
  type: 'moore',
  states: ['S0', 'S1', 'S2'],
  inputAlphabet: ['0', '1'],
  outputAlphabet: ['0', '1'],
  initialState: 'S0',
  stateOutputs: { S0: '0', S1: '1', S2: '0' },
  transitions: [
    { state: 'S0', input: '0', nextState: 'S1' },
    { state: 'S0', input: '1', nextState: 'S0' },
    { state: 'S1', input: '0', nextState: 'S2' },
    { state: 'S1', input: '1', nextState: 'S0' },
    { state: 'S2', input: '0', nextState: 'S1' },
    { state: 'S2', input: '1', nextState: 'S2' },
  ],
};
