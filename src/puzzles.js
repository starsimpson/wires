// The puzzles, in order. Each puts loose parts on a shelf; the player takes
// them out, places them, and joins them with wires. The board is
// 1000 × 750 units.
//
// id names the puzzle in what's saved, so puzzles can be reordered.
// goal says what finishes the puzzle:
//   a function (toy) => true for the toys to catch: catch three of them
//   'lamp':     light the lamp
//   'blink':    make the lamp blink on and off by itself
//   'remember': a "red one came" lamp: a red toy turns it on, it stays on
//               while other toys go by, and the switch turns it off
// belt / grabber say whether the toy belt and the grabber are there.
// teach: a kind of part that is new here; a little show of what it does
//   comes up the first time the puzzle is opened.
// guide: the steps the first time through, shown one at a time by the
//   buddy and a pointing finger. While a step is showing, only that thing can
//   be done. Steps: take a part off the shelf to a spot, wire one kind of
//   part to another, or tap the switch.
// `solution` is one machine that works; the tests check it, and that its
// parts are all on the shelf. It is never shown.

export const GRABBER = { id: 'grab', kind: 'grabber', x: 650, y: 440, fixed: true };

const eye = (see) => ({ kind: 'eye', see });
const red = { color: 'red' }, blue = { color: 'blue' }, yellow = { color: 'yellow' };
const ball = { shape: 'ball' }, star = { shape: 'star' };

export const PUZZLES = [
  {
    id: 'lamp',
    goal: 'lamp',
    shelf: [{ kind: 'switch' }, { kind: 'lamp' }],
    guide: [
      { do: 'take', kind: 'switch', to: { x: 430, y: 330 } },
      { do: 'take', kind: 'lamp', to: { x: 720, y: 330 } },
      { do: 'wire', from: 'switch', to: 'lamp' },
      { do: 'tap', kind: 'switch' },
    ],
    solution: { parts: [{ id: 's', kind: 'switch', pressed: true }, { id: 'l', kind: 'lamp' }], wires: [{ from: 's', to: 'l' }] },
  },
  {
    id: 'blink',
    goal: 'blink',
    shelf: [{ kind: 'clock' }, { kind: 'lamp' }], teach: 'clock',
    solution: { parts: [{ id: 'c', kind: 'clock' }, { id: 'l', kind: 'lamp' }], wires: [{ from: 'c', to: 'l' }] },
  },
  {
    id: 'all',
    goal: () => true, belt: true, grabber: true,
    shelf: [{ kind: 'switch' }],
    guide: [
      { do: 'take', kind: 'switch', to: { x: 400, y: 440 } },
      { do: 'wire', from: 'switch', to: 'grabber' },
      { do: 'tap', kind: 'switch' },
    ],
    solution: { parts: [{ id: 's', kind: 'switch', pressed: true }], wires: [{ from: 's', to: 'grab' }] },
  },
  {
    id: 'red',
    goal: (t) => t.color === 'red', belt: true, grabber: true,
    shelf: [eye(red)],
    teach: 'eye',
    guide: [
      { do: 'take', kind: 'eye', to: { x: 400, y: 330 } },
      { do: 'wire', from: 'eye', to: 'grabber' },
    ],
    solution: { parts: [{ id: 'e', ...eye(red) }], wires: [{ from: 'e', to: 'grab' }] },
  },
  {
    // one shape matcher on its own, before choosing between two
    id: 'onestar',
    goal: (t) => t.shape === 'star', belt: true, grabber: true,
    shelf: [eye(star)],
    teach: 'shape',
    guide: [
      { do: 'take', kind: 'eye', to: { x: 400, y: 330 } },
      { do: 'wire', from: 'eye', to: 'grabber' },
    ],
    solution: { parts: [{ id: 'e', ...eye(star) }], wires: [{ from: 'e', to: 'grab' }] },
  },
  {
    id: 'star',
    goal: (t) => t.shape === 'star', belt: true, grabber: true,
    shelf: [eye(ball), eye(star)],
    solution: { parts: [{ id: 'e', ...eye(star) }], wires: [{ from: 'e', to: 'grab' }] },
  },
  {
    id: 'notblue',
    goal: (t) => t.color !== 'blue', belt: true, grabber: true,
    // YES and NOT side by side, so NOT is seen as the opposite of YES
    shelf: [eye(blue), { kind: 'yes' }, { kind: 'not' }], teach: 'yesnot',
    solution: { parts: [{ id: 'e', ...eye(blue) }, { id: 'n', kind: 'not' }], wires: [{ from: 'e', to: 'n' }, { from: 'n', to: 'grab' }] },
  },
  {
    id: 'redball',
    goal: (t) => t.color === 'red' && t.shape === 'ball', belt: true, grabber: true,
    shelf: [eye(red), eye(ball), { kind: 'and' }, { kind: 'or' }], teach: 'and',
    solution: {
      parts: [{ id: 'r', ...eye(red) }, { id: 'b', ...eye(ball) }, { id: 'a', kind: 'and' }],
      wires: [{ from: 'r', to: 'a', slot: 0 }, { from: 'b', to: 'a', slot: 1 }, { from: 'a', to: 'grab' }],
    },
  },
  {
    id: 'yellowstar',
    goal: (t) => t.color === 'yellow' || t.shape === 'star', belt: true, grabber: true,
    shelf: [eye(yellow), eye(star), { kind: 'and' }, { kind: 'or' }], teach: 'or',
    solution: {
      parts: [{ id: 'y', ...eye(yellow) }, { id: 's', ...eye(star) }, { id: 'o', kind: 'or' }],
      wires: [{ from: 'y', to: 'o', slot: 0 }, { from: 's', to: 'o', slot: 1 }, { from: 'o', to: 'grab' }],
    },
  },
  {
    id: 'rednotstar',
    goal: (t) => t.color === 'red' && t.shape !== 'star', belt: true, grabber: true,
    shelf: [eye(red), eye(star), { kind: 'not' }, { kind: 'and' }, { kind: 'or' }],
    solution: {
      parts: [{ id: 'r', ...eye(red) }, { id: 's', ...eye(star) }, { id: 'n', kind: 'not' }, { id: 'a', kind: 'and' }],
      wires: [{ from: 'r', to: 'a', slot: 0 }, { from: 's', to: 'n' }, { from: 'n', to: 'a', slot: 1 }, { from: 'a', to: 'grab' }],
    },
  },
  {
    id: 'remember',
    goal: 'remember', belt: true,
    shelf: [eye(red), { kind: 'flipflop' }, { kind: 'switch' }, { kind: 'lamp' }], teach: 'flipflop',
    solution: {
      parts: [{ id: 'e', ...eye(red) }, { id: 'f', kind: 'flipflop' }, { id: 's', kind: 'switch' }, { id: 'l', kind: 'lamp' }],
      wires: [{ from: 'e', to: 'f', slot: 0 }, { from: 's', to: 'f', slot: 1 }, { from: 'f', to: 'l' }],
    },
  },
];

// Every kind of part, for the workbench (there are as many as you like).
// An eye with `tunable` changes what it looks for when tapped.
export const ALL_PARTS = [
  { kind: 'switch' }, { kind: 'eye', see: red, tunable: true },
  { kind: 'and' }, { kind: 'or' }, { kind: 'yes' }, { kind: 'not' }, { kind: 'xor' },
  { kind: 'flipflop' }, { kind: 'clock' }, { kind: 'delay' },
  { kind: 'lamp' }, { kind: 'bell' },
];

// The tools that come along after the first puzzle, in order. Until a
// puzzle brings them, they wait in the locked cupboard under the shelf.
export const LOCKABLE = [
  { kind: 'clock' }, eye(red), eye(star), { kind: 'yes' }, { kind: 'not' }, { kind: 'and' }, { kind: 'or' }, { kind: 'flipflop' },
];
// Matchers are two tools, one for colours and one for shapes.
export const toolKey = (item) => (item.kind === 'eye' ? (item.see.color ? 'color' : 'shape') : item.kind);

// The shelf for puzzles made in the puzzle maker: enough to build any
// choice of toys. A matcher's plug can feed many wires, so six matchers
// (three colours, three shapes) are all that's ever needed; any choice is
// at most four "colour AND shape" pairs (or NOT of at most four), joined
// with ORs.
const tunable = () => ({ kind: 'eye', see: red, tunable: true });
export const MAKER_SHELF = [
  ...Array.from({ length: 6 }, tunable),
  ...Array.from({ length: 4 }, () => ({ kind: 'and' })),
  ...Array.from({ length: 3 }, () => ({ kind: 'or' })),
  { kind: 'not' }, { kind: 'not' }, { kind: 'xor' },
];

// Tapping a tunable eye changes what it looks for, in this order.
export const EYE_CYCLE = [
  { color: 'red' }, { color: 'blue' }, { color: 'yellow' },
  { shape: 'ball' }, { shape: 'block' }, { shape: 'star' }, {},
];

// On the shelf, a matcher that can be changed slowly shows each thing it
// can look for in turn, and comes off the shelf as the one showing.
export const shelfSee = (item, t) => (item.tunable ? EYE_CYCLE[Math.floor(t / 1.3) % EYE_CYCLE.length] : item.see);

// Shelf entries are "the same" when kind and what an eye sees match.
export function sameItem(a, b) {
  return a.kind === b.kind && JSON.stringify(a.see || {}) === JSON.stringify(b.see || {}) && !!a.tunable === !!b.tunable;
}

// A shelf as a list of { item, count } for drawing.
export function shelfSlots(items) {
  const slots = [];
  for (const it of items) {
    const s = slots.find((x) => sameItem(x.item, it));
    if (s) s.count++; else slots.push({ item: it, count: 1 });
  }
  return slots;
}
