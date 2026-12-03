// The puzzles, in order. Each sets out parts on the board; the player joins
// them with wires. The board is 1000 × 750 units.
//
// goal(toy) says which toys should be caught. A puzzle with `lamp: true`
// is done when the lamp is lit instead. `solution` is one machine that
// works (the tests check it); it is never shown.

export const GRABBER = { id: 'grab', kind: 'grabber', x: 650, y: 440, fixed: true };

export const PUZZLES = [
  {
    lamp: true,
    parts: [
      { id: 's', kind: 'switch', x: 300, y: 380 },
      { id: 'l', kind: 'lamp', x: 640, y: 380 },
    ],
    solution: [{ from: 's', to: 'l' }],
  },
  {
    goal: () => true,
    parts: [{ id: 's', kind: 'switch', x: 330, y: 440 }],
    solution: [{ from: 's', to: 'grab' }],
    press: ['s'],
  },
  {
    goal: (t) => t.color === 'red',
    parts: [{ id: 'e', kind: 'eye', see: { color: 'red' }, x: 330, y: 440 }],
    solution: [{ from: 'e', to: 'grab' }],
  },
  {
    goal: (t) => t.shape === 'star',
    parts: [
      { id: 'b', kind: 'eye', see: { shape: 'ball' }, x: 330, y: 330 },
      { id: 'st', kind: 'eye', see: { shape: 'star' }, x: 330, y: 540 },
    ],
    solution: [{ from: 'st', to: 'grab' }],
  },
  {
    goal: (t) => t.color !== 'blue',
    parts: [
      { id: 'e', kind: 'eye', see: { color: 'blue' }, x: 230, y: 440 },
      { id: 'n', kind: 'not', x: 430, y: 440 },
    ],
    solution: [{ from: 'e', to: 'n' }, { from: 'n', to: 'grab' }],
  },
  {
    goal: (t) => t.color === 'red' && t.shape === 'ball',
    parts: [
      { id: 'r', kind: 'eye', see: { color: 'red' }, x: 220, y: 330 },
      { id: 'b', kind: 'eye', see: { shape: 'ball' }, x: 220, y: 550 },
      { id: 'a', kind: 'and', x: 440, y: 440 },
    ],
    solution: [{ from: 'r', to: 'a', slot: 0 }, { from: 'b', to: 'a', slot: 1 }, { from: 'a', to: 'grab' }],
  },
  {
    goal: (t) => t.color === 'yellow' || t.shape === 'star',
    parts: [
      { id: 'y', kind: 'eye', see: { color: 'yellow' }, x: 220, y: 330 },
      { id: 'st', kind: 'eye', see: { shape: 'star' }, x: 220, y: 550 },
      { id: 'o', kind: 'or', x: 440, y: 440 },
    ],
    solution: [{ from: 'y', to: 'o', slot: 0 }, { from: 'st', to: 'o', slot: 1 }, { from: 'o', to: 'grab' }],
  },
  {
    goal: (t) => t.color === 'red' && t.shape !== 'star',
    parts: [
      { id: 'r', kind: 'eye', see: { color: 'red' }, x: 190, y: 325 },
      { id: 'st', kind: 'eye', see: { shape: 'star' }, x: 190, y: 560 },
      { id: 'n', kind: 'not', x: 355, y: 560 },
      { id: 'a', kind: 'and', x: 470, y: 440 },
    ],
    solution: [
      { from: 'r', to: 'a', slot: 0 }, { from: 'st', to: 'n' },
      { from: 'n', to: 'a', slot: 1 }, { from: 'a', to: 'grab' },
    ],
  },
];

// Parts that can be taken out on the free workbench.
export const TRAY = [
  { kind: 'switch' },
  { kind: 'eye', see: { color: 'red' } },
  { kind: 'and' },
  { kind: 'or' },
  { kind: 'not' },
  { kind: 'lamp' },
  { kind: 'bell' },
];

// Tapping an eye on the workbench changes what it looks for, in this order.
export const EYE_CYCLE = [
  { color: 'red' }, { color: 'blue' }, { color: 'yellow' },
  { shape: 'ball' }, { shape: 'block' }, { shape: 'star' }, {},
];
