import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeMachine, settle, connect, ALL_TOYS, inputPort, outputPort, KINDS } from '../src/circuit.js';
import { PUZZLES, GRABBER } from '../src/puzzles.js';

function gate(kind, a, b) {
  const m = makeMachine(
    [{ id: 'a', kind: 'switch', pressed: a }, { id: 'b', kind: 'switch', pressed: b }, { id: 'g', kind }, { id: 'l', kind: 'lamp' }],
    [{ from: 'a', to: 'g', slot: 0 }, { from: 'b', to: 'g', slot: 1 }, { from: 'g', to: 'l' }],
  );
  settle(m, null);
  return m.parts.find((p) => p.id === 'l').out;
}

test('AND, OR and NOT', () => {
  assert.deepEqual([gate('and', 0, 0), gate('and', 1, 0), gate('and', 1, 1)], [false, false, true]);
  assert.deepEqual([gate('or', 0, 0), gate('or', 0, 1), gate('or', 1, 1)], [false, true, true]);
  assert.deepEqual([gate('not', 0, 0), gate('not', 1, 0)], [true, false]);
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

PUZZLES.forEach((pz, i) => {
  test(`puzzle ${i + 1}: the solution works for every toy`, () => {
    const parts = [...pz.parts, ...(pz.lamp ? [] : [GRABBER])].map((p) => ({ ...p, pressed: (pz.press || []).includes(p.id) || p.kind === 'switch' }));
    const m = makeMachine(parts, pz.solution);
    if (pz.lamp) {
      settle(m, null);
      assert.ok(m.parts.find((p) => p.kind === 'lamp').out);
      return;
    }
    for (const toy of ALL_TOYS) {
      settle(m, toy);
      assert.equal(m.parts.find((p) => p.id === 'grab').out, pz.goal(toy), JSON.stringify(toy));
    }
    // and with no wires, nothing is caught
    const empty = makeMachine(parts);
    settle(empty, ALL_TOYS[0]);
    assert.equal(empty.parts.find((p) => p.id === 'grab').out, false);
  });

  test(`puzzle ${i + 1}: parts sit on the board without overlapping`, () => {
    const parts = [...pz.parts, ...(pz.lamp ? [] : [GRABBER])];
    for (const p of parts) {
      const k = KINDS[p.kind];
      assert.ok(inputPort(p, 0).x > 20 && outputPort(p).x < 980, p.id);
      assert.ok(p.y - k.h / 2 > 260 || p.x - k.w / 2 > 300, `${p.id} is under the goal card`);
      for (const q of parts) {
        if (q === p) continue;
        const kq = KINDS[q.kind];
        const apart = Math.abs(p.x - q.x) > (k.w + kq.w) / 2 + 30 || Math.abs(p.y - q.y) > (k.h + kq.h) / 2 + 10;
        assert.ok(apart, `${p.id} and ${q.id} overlap`);
      }
    }
  });
});
