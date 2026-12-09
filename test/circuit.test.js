import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMachine, settle, tick, connect, ALL_TOYS, CLOCK_TICKS, DELAY_TICKS } from '../src/circuit.js';
import { PUZZLES, GRABBER, sameItem, MAKER_SHELF, LOCKABLE, toolKey } from '../src/puzzles.js';

function gate(kind, a, b) {
  const m = makeMachine(
    [{ id: 'a', kind: 'switch', pressed: a }, { id: 'b', kind: 'switch', pressed: b }, { id: 'g', kind }, { id: 'l', kind: 'lamp' }],
    [{ from: 'a', to: 'g', slot: 0 }, { from: 'b', to: 'g', slot: 1 }, { from: 'g', to: 'l' }],
  );
  settle(m, null);
  return m.parts.find((p) => p.id === 'l').out;
}

test('AND, OR, NOT, YES and XOR', () => {
  assert.deepEqual([gate('and', 0, 0), gate('and', 1, 0), gate('and', 1, 1)], [false, false, true]);
  assert.deepEqual([gate('or', 0, 0), gate('or', 0, 1), gate('or', 1, 1)], [false, true, true]);
  assert.deepEqual([gate('not', 0, 0), gate('not', 1, 0)], [true, false]);
  assert.deepEqual([gate('yes', 0, 0), gate('yes', 1, 0)], [false, true]);
  assert.deepEqual([gate('xor', 0, 0), gate('xor', 1, 0), gate('xor', 0, 1), gate('xor', 1, 1)], [false, true, true, false]);
});

test('a flip-flop remembers: ON turns it on, OFF turns it off', () => {
  const m = makeMachine([{ id: 'on', kind: 'switch' }, { id: 'off', kind: 'switch' }, { id: 'f', kind: 'flipflop' }],
    [{ from: 'on', to: 'f', slot: 0 }, { from: 'off', to: 'f', slot: 1 }]);
  const [on, off, f] = m.parts;
  settle(m, null); assert.equal(f.out, false);
  on.pressed = true; settle(m, null); assert.equal(f.out, true);
  on.pressed = false; settle(m, null); assert.equal(f.out, true, 'still on after ON is let go');
  off.pressed = true; settle(m, null); assert.equal(f.out, false);
});

test('a clock goes on and off by itself', () => {
  const m = makeMachine([{ id: 'c', kind: 'clock' }]);
  const seen = [];
  for (let i = 0; i < CLOCK_TICKS * 4; i++) { tick(m, null); seen.push(m.parts[0].out); }
  const changes = seen.filter((v, i) => i && v !== seen[i - 1]).length;
  assert.ok(changes >= 3, `changed ${changes} times`);
});

test('a delay passes its input on later', () => {
  const m = makeMachine([{ id: 's', kind: 'switch', pressed: true }, { id: 'd', kind: 'delay' }], [{ from: 's', to: 'd' }]);
  let first = -1;
  for (let i = 0; i < DELAY_TICKS * 3 && first < 0; i++) { tick(m, null); if (m.parts[1].out) first = i; }
  assert.ok(first >= DELAY_TICKS, `came out after ${first} ticks`);
});

test('an input takes one wire; a new one replaces it', () => {
  const m = makeMachine([{ id: 'a', kind: 'switch' }, { id: 'b', kind: 'switch' }, { id: 'l', kind: 'lamp' }]);
  assert.ok(connect(m, 'a', 'l', 0));
  assert.ok(connect(m, 'b', 'l', 0));
  assert.equal(m.wires.length, 1);
  assert.equal(m.wires[0].from, 'b');
  assert.equal(connect(m, 'l', 'a', 0), false); // a lamp has no output
});

test('a loop flickers instead of hanging', () => {
  const m = makeMachine([{ id: 'n', kind: 'not' }], [{ from: 'n', to: 'n' }]);
  assert.equal(settle(m, null), false);
});

// Toys come and go in front of the eyes: 2.2 s there, half a second gap.
function stream(m, toys, seconds) {
  const lamp = m.parts.find((p) => p.kind === 'lamp');
  let longest = 0, run = 0, ons = 0, was = false;
  for (let i = 0; i < seconds * 16; i++) {
    const k = i % 43;
    tick(m, k < 35 ? toys[Math.floor(i / 43) % toys.length] : null);
    run = lamp.out ? run + 1 : 0;
    longest = Math.max(longest, run);
    if (lamp.out && !was) ons++;
    was = lamp.out;
  }
  return { longestSecs: longest / 16, ons };
}

PUZZLES.forEach((pz, i) => {
  test(`puzzle ${i + 1}: its solution uses only parts from the shelf`, () => {
    const left = [...pz.shelf];
    for (const p of pz.solution.parts) {
      const k = left.findIndex((it) => sameItem(it, { kind: p.kind, see: p.see }));
      assert.ok(k >= 0, `${p.kind} ${JSON.stringify(p.see || '')} is not on the shelf`);
      left.splice(k, 1);
    }
  });

  test(`puzzle ${i + 1}: the solution works`, () => {
    const parts = [...pz.solution.parts, ...(pz.grabber ? [GRABBER] : [])];
    const m = makeMachine(parts, pz.solution.wires);
    if (typeof pz.goal === 'function') {
      for (const toy of ALL_TOYS) {
        settle(m, toy);
        assert.equal(m.parts.find((p) => p.id === 'grab').out, pz.goal(toy), JSON.stringify(toy));
      }
    } else if (pz.goal === 'lamp') {
      settle(m, null);
      assert.ok(m.parts.find((p) => p.kind === 'lamp').out);
    } else if (pz.goal === 'blink') {
      assert.ok(stream(m, [null], 10).ons >= 3);
    } else if (pz.goal === 'remember') {
      const red = { color: 'red', shape: 'ball' }, blue = { color: 'blue', shape: 'star' };
      assert.ok(stream(m, [blue, red, blue, blue], 20).longestSecs > 5);
      // and the switch turns it off again
      m.parts.find((p) => p.kind === 'switch').pressed = true;
      settle(m, blue);
      assert.equal(m.parts.find((p) => p.kind === 'lamp').out, false);
      // wiring the eye straight to the lamp is not enough: it goes out
      const plain = makeMachine([{ id: 'e', kind: 'eye', see: { color: 'red' } }, { id: 'l', kind: 'lamp' }], [{ from: 'e', to: 'l' }]);
      assert.ok(stream(plain, [red, red, blue, red], 20).longestSecs < 5);
    }
  });
});

// Any choice of toys made in the puzzle maker can be built from its shelf:
// a "colour AND shape" pair for each toy wanted (or for each toy not
// wanted, then NOT), joined with ORs. Matchers are shared between pairs.
test('every puzzle the maker can make can be built from its shelf', () => {
  const count = (k) => MAKER_SHELF.filter((it) => it.kind === k).length;
  for (let mask = 1; mask < 512; mask++) {
    const want = ALL_TOYS.map((_, i) => !!(mask & (1 << i)));
    const flip = want.filter(Boolean).length > 4;
    const terms = ALL_TOYS.filter((_, i) => want[i] !== flip);
    const parts = [GRABBER], wires = [];
    const eyes = new Map();
    const eye = (see) => {
      const key = JSON.stringify(see);
      if (!eyes.has(key)) { eyes.set(key, `e${eyes.size}`); parts.push({ id: eyes.get(key), kind: 'eye', see }); }
      return eyes.get(key);
    };
    let n = 0;
    const gate = (kind, ins) => { const id = `g${n++}`; parts.push({ id, kind }); ins.forEach((from, slot) => wires.push({ from, to: id, slot })); return id; };
    let out;
    if (!terms.length) out = eye({});
    else {
      const ands = terms.map((t) => gate('and', [eye({ color: t.color }), eye({ shape: t.shape })]));
      out = ands.reduce((a, b) => gate('or', [a, b]));
      if (flip) out = gate('not', [out]);
    }
    wires.push({ from: out, to: 'grab', slot: 0 });
    const used = (k) => parts.filter((p) => p.kind === k).length;
    assert.ok(used('eye') <= count('eye') && used('and') <= count('and') && used('or') <= count('or') && used('not') <= count('not'), `mask ${mask}`);
    const m = makeMachine(parts, wires);
    ALL_TOYS.forEach((toy, i) => {
      settle(m, toy);
      assert.equal(m.parts.find((p) => p.id === 'grab').out, want[i], `mask ${mask} toy ${i}`);
    });
  }
});

test('every locked tool is brought by some puzzle, in order', () => {
  const firsts = LOCKABLE.map((t) => PUZZLES.findIndex((p) => p.shelf.some((i) => toolKey(i) === toolKey(t))));
  assert.ok(firsts.every((f, i) => f > 0 && (i === 0 || f >= firsts[i - 1])), firsts.join());
});
