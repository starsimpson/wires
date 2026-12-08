import test from 'node:test';
import assert from 'node:assert/strict';
import { findSpot, clear, ROOMY } from '../src/place.js';
import { PUZZLES, GRABBER, MAKER_SHELF } from '../src/puzzles.js';

test('a part dropped on clear board stays where it is', () => {
  const p = { kind: 'lamp', x: 720, y: 330 };
  assert.deepEqual(findSpot(p, [{ kind: 'switch', x: 430, y: 330 }, p], { left: 150 }), { x: 720, y: 330 });
});

test('the spots shown while teaching leave room for a wire', () => {
  for (const pz of PUZZLES.filter((p) => p.guide)) {
    const board = pz.grabber ? [GRABBER] : [];
    for (const st of pz.guide.filter((s) => s.do === 'take')) board.push({ kind: st.kind, ...st.to });
    for (const p of board) assert.ok(clear(p, board, ROOMY), pz.id);
  }
});

test('a part dropped anywhere near another ends up clear of it', () => {
  const others = [GRABBER, { kind: 'and', x: 400, y: 300 }];
  for (const kind of ['switch', 'lamp', 'or']) for (let x = 100; x <= 990; x += 30) for (let y = 80; y <= 600; y += 30) {
    const p = { kind, x, y };
    Object.assign(p, findSpot(p, others, { left: 150 }));
    assert.ok(clear(p, others), `${kind} at ${x},${y}`);
  }
});

test('every part of a made-up puzzle dropped in one pile spreads out', () => {
  const board = [GRABBER];
  for (const item of MAKER_SHELF) {
    const p = { kind: item.kind, x: 500, y: 330 };
    Object.assign(p, findSpot(p, board, { left: 150 }));
    // the very last one may have to overlap a little, but is never buried
    if (board.length < MAKER_SHELF.length) assert.ok(clear(p, board, [-20, -8]), `${item.kind}, part ${board.length}`);
    for (const o of board) assert.ok(Math.hypot(o.x - p.x, o.y - p.y) > 70, `${item.kind} on ${o.kind}`);
    board.push(p);
  }
});
