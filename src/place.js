// Where a part ends up when it's let go. Parts never stay piled on top of
// each other: one dropped on another moves to the nearest clear spot, so
// every plug and socket can still be reached. No drawing here.
import { KINDS } from './circuit.js';

const PORT = 27; // how far a plug or socket sticks out past the part
export const ROOMY = [60, 24]; // space for a good long wire, while teaching
const SNUG = [24, 14], TOUCHING = [0, 0], SQUEEZED = [-20, -8];

function box(p) {
  const k = KINDS[p.kind];
  return {
    l: p.x - k.w / 2 - (k.inputs ? PORT : 0), r: p.x + k.w / 2 + (k.output ? PORT : 0),
    t: p.y - k.h / 2, b: p.y + k.h / 2,
  };
}
const hits = (a, b, [gx, gy]) => a.l < b.r + gx && b.l < a.r + gx && a.t < b.b + gy && b.t < a.b + gy;

export const clear = (part, others, gap = TOUCHING) => others.every((o) => o === part || !hits(box(part), box(o), gap));

// The spot for `part`, as near as can be to where it is.
//   left:  the shelf's right edge; parts and their sockets stay off it
//   avoid: a { x, y, w, h } better not covered up (the goal)
export function findSpot(part, others, { left, right = 1000, avoid = null }) {
  const k = KINDS[part.kind];
  const x0 = left + k.w / 2 + (k.inputs ? PORT : 0), x1 = right - k.w / 2 - 20;
  const y0 = k.h / 2 + 70, y1 = 600 - k.h / 2;
  const here = { x: Math.max(x0, Math.min(x1, part.x)), y: Math.max(y0, Math.min(y1, part.y)) };
  const rest = others.filter((o) => o !== part);
  const free = (p, gap) => clear({ kind: part.kind, ...p }, rest, gap);
  if (free(here, TOUCHING)) return here;
  for (const gap of [SNUG, TOUCHING, SQUEEZED]) {
    let best = null, least = Infinity;
    for (let x = x0; x <= x1; x += 15) for (let y = y0; y <= y1; y += 15) {
      let cost = Math.hypot(x - here.x, y - here.y);
      if (avoid) {
        const b = box({ kind: part.kind, x, y });
        if (b.l < avoid.x + avoid.w && b.r > avoid.x && b.t < avoid.y + avoid.h && b.b > avoid.y) cost += 250;
      }
      if (cost < least && free({ x, y }, gap)) { least = cost; best = { x, y }; }
    }
    if (best) return best;
  }
  // the board is nearly full: the spot that covers the others least
  let best = here, least = Infinity;
  for (let x = x0; x <= x1; x += 15) for (let y = y0; y <= y1; y += 15) {
    const a = box({ kind: part.kind, x, y });
    let cost = Math.hypot(x - here.x, y - here.y) / 100;
    for (const o of rest) {
      const b = box(o);
      cost += Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
    }
    if (cost < least) { least = cost; best = { x, y }; }
  }
  return best;
}
