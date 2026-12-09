// Drawing the workshop, parts, wires and toys, in board units (1000 × 750).
import { KINDS, inputPort, outputPort, ALL_TOYS } from './circuit.js';
import { shelfSee, LOCKABLE } from './puzzles.js';

export const W = 1000;
export const H = 750;
export const BELT_Y = 650;       // middle of the belt
export const SPOT_X = 650;       // where toys stop to be looked at
export const BASKET = { x: 880, y: 600 };
export const CARD = { x: 725, y: 75, w: 255, h: 180 };
export const SHELF = { x: 10, y: 80, w: 220, h: 530 };

const TOY_COLORS = { red: '#e63946', blue: '#3a86ff', yellow: '#ffc93c', grey: '#a4acb7' };
const FONT = 'ui-rounded, "SF Pro Rounded", system-ui, sans-serif';

export function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fillR(ctx, x, y, w, h, r, color) {
  rrect(ctx, x, y, w, h, r);
  ctx.fillStyle = color;
  ctx.fill();
}

export function starPath(ctx, x, y, r, inner = 0.45) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * inner : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
}

export function shapePath(ctx, shape, x, y, r) {
  if (shape === 'ball') { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
  else if (shape === 'block') rrect(ctx, x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8, r * 0.25);
  else starPath(ctx, x, y, r * 1.15);
}

// What a colour matcher catches: a ball, a block and a star, all that
// colour. When a toy matches, its own shape stands out from the other two.
function drawTrio(ctx, x, y, color, match) {
  [['ball', -17, -15], ['block', 17, -15], ['star', 0, 17]].forEach(([shape, dx, dy]) => {
    const it = match && match.shape === shape;
    drawToy(ctx, { color, shape }, x + dx, y + dy, it ? 19 : 14, match && !it ? 0.3 : 1);
  });
}

export function drawToy(ctx, toy, x, y, r = 28, alpha = 1) {
  ctx.save();
  ctx.globalAlpha *= alpha;
  shapePath(ctx, toy.shape, x, y, r);
  ctx.fillStyle = TOY_COLORS[toy.color];
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.stroke();
  // a shine
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath();
  ctx.ellipse(x - r * 0.3, y - r * 0.35, r * 0.22, r * 0.14, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawWorkshop(ctx, beltShift, withBelt) {
  ctx.fillStyle = '#e6eef2';
  ctx.fillRect(0, 0, W, H);
  // pegboard dots
  ctx.fillStyle = 'rgba(80,100,120,0.10)';
  for (let y = 80; y < 600; y += 40) for (let x = 20 + ((y / 40) % 2) * 20; x < W; x += 40) {
    ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#c9b79c';
  ctx.fillRect(0, 610, W, H - 610);
  if (!withBelt) return;
  // the belt
  fillR(ctx, -20, BELT_Y - 26, W + 40, 52, 26, '#4a4f57');
  ctx.save();
  rrect(ctx, -20, BELT_Y - 26, W + 40, 52, 26);
  ctx.clip();
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let x = -60 + (beltShift % 60); x < W + 60; x += 60) ctx.fillRect(x, BELT_Y - 26, 18, 52);
  ctx.restore();
  ctx.fillStyle = '#2f3339';
  for (let x = 30; x < W; x += 120) { ctx.beginPath(); ctx.arc(x, BELT_Y + 40, 12, 0, Math.PI * 2); ctx.fill(); }
  // where the eyes look
  ctx.setLineDash([10, 8]);
  ctx.strokeStyle = 'rgba(255,214,90,0.8)';
  ctx.lineWidth = 4;
  rrect(ctx, SPOT_X - 46, BELT_Y - 70, 92, 92, 16);
  ctx.stroke();
  ctx.setLineDash([]);
}

// The sign on a post over the basket: which toys it wants.
export const SIGN = { x: 770, y: 286, w: 220, h: 168 };

export function signCell(i) {
  return { x: SIGN.x + 44 + (i % 3) * 66, y: SIGN.y + 32 + Math.floor(i / 3) * 52 };
}

// The basket. With a goal (a catching puzzle), a sign on a post shows which
// toys it wants, ringed in green. Each toy gets a tick once the machine has
// done the right thing with it (caught it, or let it go by), and the toy in
// front of the matchers now is outlined, so it's plain which one is being
// tried.
export function drawBasket(ctx, toys, goal, proof = [], current = null, t = 0) {
  const { x, y } = BASKET;
  if (goal) {
    const c = SIGN;
    fillR(ctx, x - 7, c.y + c.h - 6, 14, y - 20 - (c.y + c.h - 6), 4, '#a06c2c');
    fillR(ctx, c.x, c.y, c.w, c.h, 18, '#ffffff');
    ctx.lineWidth = 6; ctx.strokeStyle = '#b07a38'; rrect(ctx, c.x, c.y, c.w, c.h, 18); ctx.stroke();
    ALL_TOYS.forEach((toy, i) => {
      const { x: tx, y: ty } = signCell(i);
      const want = goal(toy);
      if (current === i) {
        ctx.lineWidth = 4; ctx.strokeStyle = `rgba(255,170,30,${0.6 + 0.4 * Math.sin(t * 8)})`;
        rrect(ctx, tx - 30, ty - 25, 60, 50, 12); ctx.stroke();
      }
      if (want) {
        ctx.beginPath(); ctx.arc(tx, ty, 21, 0, Math.PI * 2);
        ctx.fillStyle = '#d8f5da'; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#57b65d'; ctx.stroke();
      }
      drawToy(ctx, toy, tx, ty, 14, want ? 1 : 0.2);
      if (proof[i]) {
        ctx.beginPath(); ctx.arc(tx + 19, ty + 14, 10, 0, Math.PI * 2);
        ctx.fillStyle = '#57b65d'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(tx + 14, ty + 14); ctx.lineTo(tx + 18, ty + 18); ctx.lineTo(tx + 24, ty + 10); ctx.stroke();
      }
    });
  }
  toys.slice(-7).forEach((t, i) => drawToy(ctx, t, x - 50 + (i % 4) * 32, y - 18 - Math.floor(i / 4) * 26, 18));
  basketShape(ctx, x, y);
}

function basketShape(ctx, x, y) {
  ctx.fillStyle = '#c98f45';
  ctx.beginPath();
  ctx.moveTo(x - 80, y - 20); ctx.lineTo(x + 80, y - 20); ctx.lineTo(x + 62, y + 70); ctx.lineTo(x - 62, y + 70);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#a06c2c';
  ctx.lineWidth = 4;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 76 + i * 3, y + i * 22); ctx.lineTo(x + 76 - i * 3, y + i * 22); ctx.stroke(); }
  fillR(ctx, x - 86, y - 28, 172, 14, 7, '#b07a38');
}

// A wire from an output port to an input port. Powered wires glow and
// carry sparks.
export function wirePoints(a, b) {
  const dx = Math.max(60, Math.abs(b.x - a.x) * 0.5);
  return [a, { x: a.x + dx, y: a.y }, { x: b.x - dx, y: b.y }, b];
}

export function bezier(p, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p[0].x + 3 * u * u * t * p[1].x + 3 * u * t * t * p[2].x + t * t * t * p[3].x,
    y: u * u * u * p[0].y + 3 * u * u * t * p[1].y + 3 * u * t * t * p[2].y + t * t * t * p[3].y,
  };
}

export function drawWire(ctx, a, b, on, t) {
  const p = wirePoints(a, b);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p[0].x, p[0].y);
  ctx.bezierCurveTo(p[1].x, p[1].y, p[2].x, p[2].y, p[3].x, p[3].y);
  ctx.strokeStyle = 'rgba(0,0,0,0.25)';
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.strokeStyle = on ? '#ff9f1c' : '#9aa3ad';
  ctx.lineWidth = 9;
  ctx.stroke();
  if (on) {
    ctx.fillStyle = '#fff3b0';
    const len = Math.hypot(b.x - a.x, b.y - a.y) + 80;
    const n = Math.max(2, Math.round(len / 70));
    for (let i = 0; i < n; i++) {
      const q = bezier(p, ((t * 1.4 * 70) / len + i / n) % 1);
      starPath(ctx, q.x, q.y, 9, 0.4);
      ctx.fill();
    }
  }
}

function port(ctx, p, kind, on) {
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fillStyle = kind === 'in' ? '#2f3339' : on ? '#ff9f1c' : '#6b7480';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  if (kind === 'in') {
    ctx.beginPath(); ctx.arc(p.x, p.y, 5, 0, Math.PI * 2); ctx.fillStyle = '#9aa3ad'; ctx.fill();
  }
}

export function drawPart(ctx, part, ins, t, opts = {}) {
  const k = KINDS[part.kind];
  const { x, y } = part;
  const left = x - k.w / 2, top = y - k.h / 2;
  ctx.save();
  if (opts.lift) { ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8; }
  switch (part.kind) {
    case 'switch': {
      fillR(ctx, left, top, k.w, k.h, 18, '#596273');
      ctx.shadowColor = 'transparent';
      // a push button: grey when off, lit up when on (no red or green, so
      // it can't be mixed up with the toys' colours)
      if (part.pressed) {
        const g = ctx.createRadialGradient(x, y, 10, x, y, 50);
        g.addColorStop(0, 'rgba(255,230,120,0.9)'); g.addColorStop(1, 'rgba(255,230,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 50, 0, Math.PI * 2); ctx.fill();
      }
      const dip = opts.dip || 0; // pushed in a little, as the buddy lands on it
      ctx.beginPath(); ctx.arc(x, y + (part.pressed ? 2 : 0) + dip * 5, 30 - dip * 4, 0, Math.PI * 2);
      ctx.fillStyle = part.pressed ? '#ffe066' : '#aab3bf';
      ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = part.pressed ? '#f4a300' : '#3f4653'; ctx.stroke();
      break;
    }
    case 'eye': {
      // A matcher: its window shows the one thing it matches. A colour is
      // a ball, a block and a star, all that colour; a shape is a hole cut in
      // a board, like a shape sorter. When the toy in front matches, the box
      // glows and the toy shows in the window.
      const see = part.see || {};
      if (part.out) { ctx.shadowColor = 'rgba(255,200,60,0.9)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 0; }
      fillR(ctx, left, top, k.w, k.h, 20, part.out ? '#ffc93c' : '#596273');
      ctx.shadowColor = 'transparent';
      const wx = left + 11, wy = top + 11, ww = k.w - 22;
      if (see.shape) {
        fillR(ctx, wx, wy, ww, ww, 12, opts.locked ? '#d5dbe3' : '#e0b77a');
        ctx.fillStyle = opts.locked ? 'rgba(80,90,110,0.2)' : 'rgba(120,80,30,0.25)';
        for (let i = 1; i < 4; i++) ctx.fillRect(wx + 4, wy + i * ww / 4, ww - 8, 2);
        shapePath(ctx, see.shape, x, y, 24);
        ctx.fillStyle = opts.locked ? '#596273' : '#3b2a1a'; ctx.fill();
      } else {
        fillR(ctx, wx, wy, ww, ww, 12, '#ffffff');
        if (see.color) {
          drawTrio(ctx, x, y, opts.locked ? 'grey' : see.color, part.out && opts.toy);
        } else {
          ctx.setLineDash([6, 6]); ctx.lineWidth = 4; ctx.strokeStyle = '#9aa3ad';
          ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      if (part.out && opts.toy && see.shape) drawToy(ctx, opts.toy, x, y, 24);
      if (part.tunable || (part.item && part.item.tunable)) {
        // a round-arrow badge: tap me to change what I look for
        const bx = left + k.w - 4, by = top + k.h - 4;
        ctx.beginPath(); ctx.arc(bx, by, 15, 0, Math.PI * 2);
        ctx.fillStyle = '#8e5cc4'; ctx.fill();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.arc(bx, by, 8, -Math.PI * 0.9, Math.PI * 0.55); ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.moveTo(bx - 12, by - 4); ctx.lineTo(bx - 4, by - 4); ctx.lineTo(bx - 8, by + 3); ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'and':
    case 'or':
    case 'xor':
    case 'yes':
    case 'not': {
      // the usual logic symbols, drawn on short leads
      const fill = part.out ? '#ffb347' : '#a9b6c8';
      const xL = left + 22, xR = left + k.w - 10, t0 = top + 8, b0 = top + k.h - 8;
      ctx.shadowColor = 'transparent';
      ctx.lineCap = 'round';
      for (let slot = 0; slot < k.inputs; slot++) {
        const p = inputPort(part, slot);
        ctx.strokeStyle = ins[slot] ? '#ff9f1c' : '#3a3f63'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(xL + (part.kind === 'or' || part.kind === 'xor' ? 14 : 2), p.y); ctx.stroke();
      }
      ctx.strokeStyle = part.out ? '#ff9f1c' : '#3a3f63';
      ctx.beginPath(); ctx.moveTo(xR, y); ctx.lineTo(outputPort(part).x, y); ctx.stroke();
      if (opts.lift) { ctx.shadowColor = 'rgba(0,0,0,0.3)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8; }
      ctx.beginPath();
      if (part.kind === 'and') {
        const r = (b0 - t0) / 2, xm = xR - r;
        ctx.moveTo(xL, t0); ctx.lineTo(xm, t0); ctx.arc(xm, y, r, -Math.PI / 2, Math.PI / 2); ctx.lineTo(xL, b0); ctx.closePath();
      } else if (part.kind === 'not' || part.kind === 'yes') {
        // YES is the same triangle without the little ring
        const tip = part.kind === 'not' ? xR - 18 : xR;
        ctx.moveTo(xL, t0); ctx.lineTo(tip, y); ctx.lineTo(xL, b0); ctx.closePath();
      } else {
        const xs = part.kind === 'xor' ? xL + 12 : xL;
        ctx.moveTo(xs, t0);
        ctx.quadraticCurveTo(xs + (xR - xs) * 0.6, t0, xR, y);
        ctx.quadraticCurveTo(xs + (xR - xs) * 0.6, b0, xs, b0);
        ctx.quadraticCurveTo(xs + 26, y, xs, t0);
        ctx.closePath();
      }
      ctx.fillStyle = fill; ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 6; ctx.strokeStyle = '#3a3f63'; ctx.lineJoin = 'round'; ctx.stroke();
      if (part.kind === 'xor') {
        ctx.beginPath(); ctx.moveTo(xL - 2, t0); ctx.quadraticCurveTo(xL + 24, y, xL - 2, b0); ctx.stroke();
      }
      if (part.kind === 'not') {
        ctx.beginPath(); ctx.arc(xR - 9, y, 9, 0, Math.PI * 2);
        ctx.fillStyle = fill; ctx.fill(); ctx.stroke();
      }
      break;
    }
    case 'flipflop': {
      // memory: a slider. Power on the top input (arrow up) pushes the knob
      // up, and it lights; power on the bottom input (arrow down) pushes it
      // down. It stays wherever it was last pushed.
      fillR(ctx, left, top, k.w, k.h, 18, '#596273');
      ctx.shadowColor = 'transparent';
      const on = !!part.memory;
      const tx = x + 22, tTop = top + 12, tBot = top + k.h - 12;
      fillR(ctx, tx - 20, tTop, 40, tBot - tTop, 20, '#2f3442');
      // the "on" end of the track is tinted
      ctx.save(); rrect(ctx, tx - 20, tTop, 40, tBot - tTop, 20); ctx.clip();
      ctx.fillStyle = 'rgba(255,214,90,0.28)'; ctx.fillRect(tx - 20, tTop, 40, (tBot - tTop) / 2);
      ctx.restore();
      const want = on ? y - 26 : y + 26;
      part.ky = part.ky == null ? want : part.ky + (want - part.ky) * 0.35;
      if (on) {
        const g = ctx.createRadialGradient(tx, part.ky, 6, tx, part.ky, 44);
        g.addColorStop(0, 'rgba(255,230,120,0.9)'); g.addColorStop(1, 'rgba(255,230,120,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(tx, part.ky, 44, 0, Math.PI * 2); ctx.fill();
      }
      ctx.beginPath(); ctx.arc(tx, part.ky, 18, 0, Math.PI * 2);
      ctx.fillStyle = on ? '#ffe066' : '#8d96a3'; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = on ? '#f4a300' : '#4a5160'; ctx.stroke();
      // arrows by the inputs: up turns on, down turns off
      [[-1, 0], [1, 1]].forEach(([dir, slot]) => {
        const ay = y + dir * 30, ax = left + 36;
        ctx.fillStyle = ins[slot] ? '#ff9f1c' : '#d5dbe3';
        ctx.beginPath();
        ctx.moveTo(ax, ay + dir * 12); ctx.lineTo(ax + 15, ay - dir * 9); ctx.lineTo(ax - 15, ay - dir * 9);
        ctx.closePath(); ctx.fill();
      });
      break;
    }
    case 'clock': {
      // While the hand is in the shaded half, the clock is on.
      ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff'; ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, 46, -Math.PI / 2, Math.PI / 2); ctx.closePath();
      ctx.fillStyle = part.out ? '#ffc861' : '#ffe3a8'; ctx.fill();
      ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2);
      ctx.lineWidth = 7; ctx.strokeStyle = part.out ? '#ff9f1c' : '#596273'; ctx.stroke();
      ctx.fillStyle = '#596273';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 36, y + Math.sin(a) * 36, i % 3 ? 2.5 : 4.5, 0, Math.PI * 2); ctx.fill();
      }
      const phase = part.phase != null ? part.phase : (t * 0.5) % 1;
      const a = phase * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = '#3a3f63'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30); ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fillStyle = '#3a3f63'; ctx.fill();
      break;
    }
    case 'delay': {
      // a little track: the signal walks along it before it comes out
      fillR(ctx, left, top, k.w, k.h, 18, '#596273');
      ctx.shadowColor = 'transparent';
      const line = part.line || [];
      const n = 8;
      for (let i = 0; i < n; i++) {
        const v = line[Math.floor(((i + 0.5) / n) * line.length)];
        ctx.beginPath(); ctx.arc(left + 20 + i * ((k.w - 40) / (n - 1)), y, 8, 0, Math.PI * 2);
        ctx.fillStyle = v ? '#ffb347' : '#3a3f4a'; ctx.fill();
      }
      break;
    }
    case 'lamp': {
      const on = part.out;
      if (on) {
        const g = ctx.createRadialGradient(x, y - 10, 10, x, y - 10, 120);
        g.addColorStop(0, 'rgba(255,230,120,0.8)'); g.addColorStop(1, 'rgba(255,230,120,0)');
        ctx.fillStyle = g; ctx.fillRect(x - 120, y - 130, 240, 240);
      }
      ctx.beginPath(); ctx.arc(x, y - 12, 38, 0, Math.PI * 2);
      ctx.fillStyle = on ? '#ffe066' : '#f1f3f5'; ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 4; ctx.strokeStyle = on ? '#f4a300' : '#9aa3ad'; ctx.stroke();
      fillR(ctx, x - 22, y + 22, 44, 30, 6, '#8d99a6');
      ctx.strokeStyle = on ? '#f08c00' : '#b0b8c1'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 12, y + 20); ctx.lineTo(x - 6, y - 14); ctx.lineTo(x, y - 4); ctx.lineTo(x + 6, y - 14); ctx.lineTo(x + 12, y + 20); ctx.stroke();
      break;
    }
    case 'bell': {
      const swing = part.out ? Math.sin(t * 22) * 0.25 : 0;
      ctx.translate(x, y - 40); ctx.rotate(swing); ctx.translate(-x, -(y - 40));
      ctx.fillStyle = '#f2b705';
      ctx.beginPath();
      ctx.moveTo(x - 45, y + 30);
      ctx.quadraticCurveTo(x - 38, y - 40, x, y - 42);
      ctx.quadraticCurveTo(x + 38, y - 40, x + 45, y + 30);
      ctx.closePath(); ctx.fill();
      ctx.shadowColor = 'transparent';
      fillR(ctx, x - 50, y + 26, 100, 12, 6, '#d99a00');
      ctx.beginPath(); ctx.arc(x, y + 44, 10, 0, Math.PI * 2); ctx.fillStyle = '#a66f00'; ctx.fill();
      break;
    }
    case 'grabber': {
      fillR(ctx, left, top, k.w, k.h, 16, '#3d7ea6');
      ctx.shadowColor = 'transparent';
      fillR(ctx, left + 12, top + 12, k.w - 24, 26, 10, '#2c5f80');
      ctx.beginPath(); ctx.arc(x, y + 18, 14, 0, Math.PI * 2);
      ctx.fillStyle = part.out ? '#ffe066' : '#1f3f55'; ctx.fill();
      break;
    }
  }
  ctx.restore();
  for (let slot = 0; slot < k.inputs; slot++) port(ctx, inputPort(part, slot), 'in', ins[slot]);
  if (k.output) port(ctx, outputPort(part), 'out', part.out);
}

// The eye's line of sight to the spot on the belt.
export function drawSight(ctx, part) {
  ctx.save();
  ctx.setLineDash([4, 12]);
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.strokeStyle = part.out ? 'rgba(255,190,40,0.9)' : 'rgba(90,100,120,0.25)';
  ctx.beginPath(); ctx.moveTo(part.x, part.y); ctx.lineTo(SPOT_X, BELT_Y - 24); ctx.stroke();
  ctx.restore();
}

// The grabber's arm: from the machine down to the claw at (cx, cy).
export function drawArm(ctx, grabber, cx, cy, closed) {
  const top = grabber.y + KINDS.grabber.h / 2;
  ctx.strokeStyle = '#596273';
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(grabber.x, top); ctx.lineTo(grabber.x, top + 20); ctx.lineTo(cx, cy - 30); ctx.stroke();
  ctx.lineWidth = 9;
  const s = closed ? 20 : 34;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx - s, cy - 8); ctx.lineTo(cx - s + 8, cy + 14);
  ctx.moveTo(cx, cy - 30); ctx.lineTo(cx + s, cy - 8); ctx.lineTo(cx + s - 8, cy + 14);
  ctx.stroke();
}

// The goal card for the lamp puzzles: a little moving picture of what
// should happen. Three stars under it fill in as it gets done.
export function drawGoalCard(ctx, puzzle, progress, t) {
  const c = CARD;
  fillR(ctx, c.x, c.y, c.w, c.h, 18, '#ffffff');
  ctx.lineWidth = 4; ctx.strokeStyle = '#c9d3dc'; rrect(ctx, c.x, c.y, c.w, c.h, 18); ctx.stroke();
  const g = puzzle.goal;
  ctx.save();
  rrect(ctx, c.x, c.y, c.w, c.h, 18);
  ctx.clip();
  ctx.translate(c.x + c.w / 2, c.y + c.h / 2);
  ctx.scale(0.5, 0.5);
  const lamp = { kind: 'lamp', x: 150, y: 0, out: true };
  if (g === 'lamp') {
    const sw = { kind: 'switch', x: -150, y: 0, pressed: true, out: true };
    drawWire(ctx, outputPort(sw), inputPort(lamp, 0), true, t);
    drawPart(ctx, sw, [], t);
  } else if (g === 'blink') {
    lamp.out = Math.floor(t * 1.5) % 2 === 0;
    for (let i = 0; i < 3; i++) {
      ctx.globalAlpha = 0.25 + 0.25 * i;
      drawPart(ctx, { kind: 'lamp', x: -200 + i * 90, y: 0, out: i % 2 === 0 }, [], t);
    }
    ctx.globalAlpha = 1;
  } else {
    // remember: a red toy goes by under a red matcher and the lamp lights;
    // other toys go by and it stays lit; then a finger taps the switch and
    // it goes out
    // (smaller, to fit; the switch sits under the lamp, not in a row
    // with it, so it doesn't look wired straight to it)
    ctx.scale(0.8, 0.8);
    const cyc = t % 10, row = [{ color: 'red', shape: 'ball' }, { color: 'blue', shape: 'star' }, { color: 'yellow', shape: 'block' }];
    const x0 = -400 + cyc * 130, EX = -190, TAP = 6.5;
    lamp.x = 200; lamp.y = -110;
    lamp.out = x0 > EX && cyc < TAP;
    const sees = Math.abs(x0 - EX) < 50;
    ctx.fillStyle = '#4a4f57'; ctx.fillRect(-330, 140, 660, 24);
    drawPart(ctx, { kind: 'eye', x: EX, y: -80, see: { color: 'red' }, out: sees }, [], t);
    const sw = { kind: 'switch', x: 200, y: 25, pressed: cyc >= TAP, out: cyc >= TAP };
    drawPart(ctx, sw, [], t);
    row.forEach((toy, i) => {
      const tx = x0 - i * 190;
      if (tx > -350 && tx < 350) drawToy(ctx, toy, tx, 112, 28);
    });
    if (cyc > TAP - 1 && cyc < TAP + 0.6) drawHand(ctx, sw, sw, cyc - (TAP - 1));
    if (cyc >= TAP && cyc < TAP + 0.6) drawRipple(ctx, sw, (cyc - TAP) / 0.6);
  }
  drawPart(ctx, lamp, [lamp.out], t);
  ctx.restore();
  for (let i = 0; i < 3; i++) {
    const x = c.x + c.w / 2 + (i - 1) * 34, y = c.y + c.h + 22;
    starPath(ctx, x, y, 14);
    ctx.fillStyle = i < Math.floor(progress * 3 + 1e-6) ? '#ffc93c' : 'rgba(255,255,255,0.8)';
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,90,40,0.5)'; ctx.stroke();
  }
}

// Darken everything except a few round holes, to show where to look.
export function drawSpotlight(ctx, holes, alpha = 1) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-50, -50, W + 100, H + 100);
  for (const h of holes) { ctx.moveTo(h.x + h.r, h.y); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2, true); }
  ctx.fillStyle = `rgba(30,34,60,${0.42 * alpha})`;
  ctx.fill('evenodd');
  ctx.restore();
}

// A little try-it card for a new kind of part, in the middle of the board.
// Switches feed the part and a lamp shows what comes out; the child taps
// the switches (they stay on or off) to find out what it does. For a
// matcher, tapping the toy brings the next toy. Positions are from the
// card's middle.
export const DEMO = { x: 200, y: 140, w: 600, h: 360 };
export const DEMO_DONE = { x: 250, y: 130, r: 38 };
const DEMO_TOYS = [{ color: 'red', shape: 'ball' }, { color: 'blue', shape: 'star' }, { color: 'red', shape: 'block' }, { color: 'yellow', shape: 'ball' }];
const SHAPE_TOYS = [{ color: 'yellow', shape: 'ball' }, { color: 'blue', shape: 'star' }, { color: 'red', shape: 'block' }, { color: 'yellow', shape: 'star' }];

export function demoLayout(kind, st, t) {
  const sw = (i, x, y) => ({ kind: 'switch', x, y, pressed: !!st.sw[i], out: !!st.sw[i], tap: i });
  const lamp = (x, y, on) => ({ kind: 'lamp', x, y, out: on });
  if (kind === 'eye' || kind === 'shape') {
    // a colour matcher looking for red, or a shape matcher looking for stars
    const shape = kind === 'shape', list = shape ? SHAPE_TOYS : DEMO_TOYS;
    const toy = list[st.toy % list.length];
    const see = shape ? { shape: 'star' } : { color: 'red' };
    const eye = { kind: 'eye', x: -30, y: -50, see, out: shape ? toy.shape === 'star' : toy.color === 'red', toy };
    return { parts: [eye, lamp(170, -50, eye.out)], wires: [[0, 1, 0]], toy, toyAt: { x: -170, y: 90 }, sight: eye };
  }
  if (kind === 'clock') {
    const clock = { kind: 'clock', x: -90, y: 0, phase: (t * 0.4) % 1 };
    clock.out = clock.phase < 0.5;
    return { parts: [clock, lamp(150, 0, clock.out)], wires: [[0, 1, 0]] };
  }
  if (kind === 'flipflop') {
    if (st.sw[1]) st.mem = false; else if (st.sw[0]) st.mem = true;
    const ff = { kind: 'flipflop', x: 0, y: 0, memory: !!st.mem, out: !!st.mem, ins: [!!st.sw[0], !!st.sw[1]] };
    return { parts: [sw(0, -200, -80), sw(1, -200, 80), ff, lamp(170, -20, ff.out)], wires: [[0, 2, 0], [1, 2, 1], [2, 3, 0]] };
  }
  if (kind === 'yesnot') {
    const v = !!st.sw[0];
    const yes = { kind: 'yes', x: -10, y: -80, out: v, ins: [v] }, not = { kind: 'not', x: -10, y: 80, out: !v, ins: [v] };
    return { parts: [sw(0, -210, 0), yes, not, lamp(150, -95, v), lamp(150, 65, !v)], wires: [[0, 1, 0], [0, 2, 0], [1, 3, 0], [2, 4, 0]] };
  }
  const two = kind !== 'not';
  const ins = two ? [!!st.sw[0], !!st.sw[1]] : [!!st.sw[0]];
  const fn = { and: (a, b) => a && b, or: (a, b) => a || b, xor: (a, b) => a !== b, not: (a) => !a }[kind];
  const gate = { kind, x: 0, y: 0, out: fn(...ins), ins };
  const sws = two ? [sw(0, -200, -80), sw(1, -200, 80)] : [sw(0, -200, 0)];
  return {
    parts: [...sws, gate, lamp(170, -20, gate.out)],
    wires: [...sws.map((s, i) => [i, sws.length, i]), [sws.length, sws.length + 1, 0]],
  };
}

export function drawDemo(ctx, demo, t) {
  const d = DEMO;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.25)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 10;
  fillR(ctx, d.x, d.y, d.w, d.h, 28, '#ffffff');
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 6; ctx.strokeStyle = '#ffc93c'; rrect(ctx, d.x, d.y, d.w, d.h, 28); ctx.stroke();
  ctx.translate(d.x + d.w / 2, d.y + d.h / 2);
  const L = demoLayout(demo.kind, demo, t);
  if (L.toy) {
    ctx.fillStyle = '#4a4f57'; ctx.fillRect(-270, L.toyAt.y + 22, 260, 24);
    ctx.setLineDash([4, 12]); ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.strokeStyle = L.sight.out ? 'rgba(255,190,40,0.9)' : 'rgba(90,100,120,0.3)';
    ctx.beginPath(); ctx.moveTo(L.sight.x, L.sight.y); ctx.lineTo(L.toyAt.x, L.toyAt.y - 10); ctx.stroke(); ctx.setLineDash([]);
    drawToy(ctx, L.toy, L.toyAt.x, L.toyAt.y, 30 + Math.sin(t * 4) * 2);
  }
  for (const [a, b, slot] of L.wires) drawWire(ctx, outputPort(L.parts[a]), inputPort(L.parts[b], slot), L.parts[a].out, t);
  for (const p of L.parts) drawPart(ctx, p, p.ins || [], t, { toy: p.toy });
  // until something has been tried, a finger shows where to tap
  const tapAt = L.toy ? L.toyAt : L.parts.find((p) => p.tap != null);
  if (tapAt && !demo.tried && demo.age > 1) drawHand(ctx, tapAt, tapAt, demo.age);
  if (demo.ready) {
    const s = 1 + Math.sin(t * 4) * 0.05, c = DEMO_DONE;
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(s, s);
    ctx.beginPath(); ctx.arc(0, 0, c.r, 0, Math.PI * 2);
    ctx.fillStyle = '#57b65d'; ctx.fill(); ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(-15, 1); ctx.lineTo(-4, 13); ctx.lineTo(16, -11); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

// Buttons along the top: the puzzles, then puzzles made in the maker,
// then the maker and the workbench at the right.
export function topButtons(count, custom) {
  const out = [];
  for (let i = 0; i < count; i++) out.push({ key: i, x: 40 + i * 51, y: 34, r: 22 });
  for (let i = 0; i < custom; i++) out.push({ key: `c${i}`, x: 40 + (count + i) * 51 + 8, y: 34, r: 22 });
  out.push({ key: 'party', x: W - 200, y: 34, r: 27 });
  out.push({ key: 'maker', x: W - 128, y: 34, r: 27 });
  out.push({ key: 'bench', x: W - 56, y: 34, r: 27 });
  return out;
}

export function drawTop(ctx, current, done, custom, t = 0) {
  const all = done.every(Boolean);
  for (const b of topButtons(done.length, custom)) {
    const on = b.key === current;
    if (b.key === 'party') { drawPresent(ctx, b, all, on, t); continue; }
    const isCustom = typeof b.key === 'string' && b.key[0] === 'c';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = on ? '#3a3f63' : b.key === 'bench' ? '#ffe8b3' : b.key === 'maker' ? '#e3d7ff' : isCustom ? '#efe6ff' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#9aa3ad'; ctx.stroke();
    if (b.key === 'bench') {
      // a little toolbox
      const c = on ? '#ffc93c' : '#d9534f';
      fillR(ctx, b.x - 16, b.y - 6, 32, 20, 4, c);
      ctx.strokeStyle = c; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(b.x - 7, b.y - 6); ctx.lineTo(b.x - 7, b.y - 13); ctx.lineTo(b.x + 7, b.y - 13); ctx.lineTo(b.x + 7, b.y - 6); ctx.stroke();
    } else if (b.key === 'maker') {
      // a pencil
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(-0.8);
      fillR(ctx, -16, -5, 26, 10, 2, on ? '#ffc93c' : '#8e5cc4');
      ctx.fillStyle = '#f2d29b'; ctx.beginPath(); ctx.moveTo(10, -5); ctx.lineTo(19, 0); ctx.lineTo(10, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (isCustom) {
      // a toy picture, so it's clear it's one of ours
      drawToy(ctx, ALL_TOYS[(+b.key.slice(1) * 4) % 9], b.x, b.y, 11);
    } else if (done[b.key]) {
      starPath(ctx, b.x, b.y, 16); ctx.fillStyle = '#ffc93c'; ctx.fill();
    } else {
      // the puzzle's number
      ctx.fillStyle = on ? '#ffffff' : '#596273';
      ctx.font = `800 22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(b.key + 1), b.x, b.y + 1);
    }
  }
}

// The party room's button: a wrapped present, greyed out until every
// puzzle is done; then it's bright and gives a little wiggle now and then.
function drawPresent(ctx, b, open, on, t) {
  ctx.save();
  ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
  ctx.fillStyle = on ? '#3a3f63' : open ? '#ffe3ee' : '#eef1f4'; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = open ? '#ff8fab' : '#c9d0d8'; ctx.stroke();
  ctx.translate(b.x, b.y + 2);
  if (open && !on) ctx.rotate(Math.sin(t * 9) * 0.15 * Math.max(0, Math.sin(t * 1.3) - 0.6) * 2.5);
  ctx.globalAlpha = open ? 1 : 0.4;
  const box = open ? '#e63946' : '#9aa3ad', ribbon = open ? '#ffc93c' : '#c9d0d8';
  fillR(ctx, -14, -6, 28, 20, 3, box);
  fillR(ctx, -16, -12, 32, 8, 3, box);
  ctx.fillStyle = ribbon; ctx.fillRect(-3, -12, 6, 26);
  ctx.beginPath(); ctx.ellipse(-6, -15, 6, 4, -0.5, 0, Math.PI * 2); ctx.ellipse(6, -15, 6, 4, 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// The shelf of loose parts down the left. slots: [{ item, count }].
export function shelfCells(slots) {
  const cols = slots.length > 6 ? 2 : 1;
  const rows = Math.ceil(slots.length / cols) || 1;
  const cw = SHELF.w / 2, rh = Math.min(86, (SHELF.h - 20) / rows);
  return slots.map((s, i) => ({
    ...s,
    x: SHELF.x + (cols === 1 ? 70 : cw / 2 + (i % cols) * cw),
    y: SHELF.y + 20 + rh / 2 + Math.floor(i / cols) * rh,
    scale: Math.min(cols === 1 ? 0.75 : 0.55, rh / 150),
  }));
}

// The tools still to come, in a cupboard at the bottom of the shelf: small
// and grey. Each has its own place, so nothing shifts as they come out.
// Rows the loose parts need (used: how many kinds are on the shelf) are
// left out.
const LOCK_ROW = 54;
export function lockedCells() {
  const bottom = SHELF.y + SHELF.h - 8, rows = Math.ceil(LOCKABLE.length / 2);
  return LOCKABLE.map((item, i) => ({
    item, x: SHELF.x + 38 + (i % 2) * 64, y: bottom - (rows - Math.floor(i / 2) - 0.5) * LOCK_ROW, scale: 0.33,
  }));
}
export function visibleLocked(locked, used) {
  const top = SHELF.y + 20 + used * 86;
  return lockedCells().filter((c) => locked.includes(c.item) && c.y - LOCK_ROW / 2 >= top);
}

export function drawLocked(ctx, cells, t, wiggle) {
  if (!cells.length) return;
  const top = Math.min(...cells.map((c) => c.y)) - LOCK_ROW / 2, bottom = SHELF.y + SHELF.h - 6;
  fillR(ctx, SHELF.x + 6, top, 128, bottom - top, 14, '#d3dae1');
  for (const c of cells) {
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.translate(c.x, c.y);
    if (wiggle && wiggle.item === c.item) ctx.rotate(Math.sin(wiggle.age * 30) * 0.2 * Math.max(0, 1 - wiggle.age / 0.5));
    ctx.scale(c.scale, c.scale); ctx.translate(-c.x, -c.y);
    drawPart(ctx, { ...c.item, x: c.x, y: c.y, out: false, phase: (t * 0.15) % 1 }, [false, false], t, { locked: true });
    ctx.restore();
  }
  // one padlock for the whole cupboard
  const x = SHELF.x + 70, y = top + 2;
  ctx.lineWidth = 4; ctx.strokeStyle = '#7b8592';
  ctx.beginPath(); ctx.arc(x, y - 5, 6, Math.PI, 0); ctx.stroke();
  fillR(ctx, x - 10, y - 5, 20, 15, 4, '#7b8592');
  ctx.beginPath(); ctx.arc(x, y + 2, 2.5, 0, Math.PI * 2); ctx.fillStyle = '#ffffff'; ctx.fill();
}

// A tool coming out of the cupboard: it shakes, gets its colours, and
// floats up to its place on the shelf (c). age is in seconds.
export function drawUnlock(ctx, from, c, age, t) {
  const p = Math.max(0, Math.min(1, (age - 0.6) / 0.9)), e = p * p * (3 - 2 * p);
  const x = from.x + (c.x - from.x) * e + Math.sin(e * Math.PI) * 60, y = from.y + (c.y - from.y) * e;
  const s = from.scale + (c.scale - from.scale) * e + Math.sin(e * Math.PI) * 0.25;
  ctx.save();
  ctx.translate(x, y);
  if (age < 0.6) ctx.rotate(Math.sin(age * 34) * 0.2);
  ctx.scale(s, s); ctx.translate(-x, -y);
  drawPart(ctx, { ...c.item, x, y, out: false }, [false, false], t, { locked: age < 0.4 });
  ctx.restore();
}

export function drawShelf(ctx, slots, t, unlimited, hide = []) {
  const cells = shelfCells(slots);
  const cols = slots.length > 6 ? 2 : 1;
  const w = cols === 1 ? 140 : SHELF.w;
  fillR(ctx, SHELF.x, SHELF.y, w, SHELF.h, 18, 'rgba(255,255,255,0.75)');
  // wooden shelf boards
  ctx.fillStyle = '#c9a477';
  for (const c of cells) ctx.fillRect(c.x - 52, c.y + 34, 104, 6);
  for (const c of cells) {
    if (hide.includes(c.item)) continue;
    ctx.save();
    ctx.globalAlpha = c.count ? 1 : 0.25;
    ctx.translate(c.x, c.y); ctx.scale(c.scale, c.scale); ctx.translate(-c.x, -c.y);
    drawPart(ctx, { ...c.item, see: shelfSee(c.item, t), x: c.x, y: c.y, out: false }, [false, false], t);
    ctx.restore();
    if (!unlimited && c.count > 1) {
      ctx.beginPath(); ctx.arc(c.x + 38, c.y - 26, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#3a3f63'; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `800 17px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(c.count), c.x + 38, c.y - 25);
    }
  }
  return cells;
}

// Rings spreading from a button the buddy has just landed on. age: 0 to 1.
export function drawRipple(ctx, p, age) {
  ctx.save();
  ctx.lineWidth = 7 * (1 - age);
  ctx.strokeStyle = `rgba(255,159,28,${1 - age})`;
  for (const r of [34, 20]) { ctx.beginPath(); ctx.arc(p.x, p.y, r + age * 40, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
}

// The see-through hand that shows what to do: it moves from a to b.
export function drawHand(ctx, a, b, t) {
  const p = Math.min(1, (t % 2.4) / 1.6);
  const e = p * p * (3 - 2 * p);
  const x = a.x + (b.x - a.x) * e, y = a.y + (b.y - a.y) * e;
  ctx.save();
  ctx.globalAlpha = 0.85 * Math.min(1, (2.4 - (t % 2.4)) * 2);
  ctx.setLineDash([8, 10]); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(58,63,99,0.35)';
  ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(x, y); ctx.stroke(); ctx.setLineDash([]);
  // a fingertip pressing
  ctx.beginPath(); ctx.arc(x, y, 22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fill();
  ctx.lineWidth = 5; ctx.strokeStyle = '#3a3f63'; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, 9, 0, Math.PI * 2); ctx.fillStyle = '#3a3f63'; ctx.fill();
  ctx.restore();
}

// The puzzle maker: tap toys to choose which ones should be caught.
export const MAKER = { x: 300, y: 130, cell: 130, done: { x: 760, y: 520, r: 64 } };
export function makerCells() {
  return ALL_TOYS.map((toy, i) => ({ toy, i, x: MAKER.x + 65 + (i % 3) * MAKER.cell, y: MAKER.y + 65 + Math.floor(i / 3) * MAKER.cell }));
}

export function drawMaker(ctx, chosen, t) {
  // it's the basket's sign, big: choosing toys here is choosing what the
  // basket will want
  const px = MAKER.x + MAKER.cell * 1.5;
  fillR(ctx, px - 9, MAKER.y + MAKER.cell * 3 + 10, 18, 600 - (MAKER.y + MAKER.cell * 3 + 10), 5, '#a06c2c');
  basketShape(ctx, px, 640);
  fillR(ctx, MAKER.x - 20, MAKER.y - 20, MAKER.cell * 3 + 40, MAKER.cell * 3 + 40, 24, '#ffffff');
  ctx.lineWidth = 8; ctx.strokeStyle = '#b07a38'; rrect(ctx, MAKER.x - 20, MAKER.y - 20, MAKER.cell * 3 + 40, MAKER.cell * 3 + 40, 24); ctx.stroke();
  for (const c of makerCells()) {
    const on = chosen.includes(c.i);
    if (on) {
      ctx.beginPath(); ctx.arc(c.x, c.y, 52, 0, Math.PI * 2);
      ctx.fillStyle = '#d8f5da'; ctx.fill();
      ctx.lineWidth = 7; ctx.strokeStyle = '#57b65d'; ctx.stroke();
    }
    drawToy(ctx, c.toy, c.x, c.y, 34, on ? 1 : 0.3);
  }
  const d = MAKER.done;
  const ready = chosen.length > 0;
  ctx.save();
  ctx.globalAlpha = ready ? 1 : 0.35;
  const s = ready ? 1 + Math.sin(t * 4) * 0.04 : 1;
  ctx.translate(d.x, d.y); ctx.scale(s, s);
  ctx.beginPath(); ctx.arc(0, 0, d.r, 0, Math.PI * 2);
  ctx.fillStyle = '#57b65d'; ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = '#fff'; ctx.stroke();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 14; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-26, 2); ctx.lineTo(-6, 22); ctx.lineTo(28, -20); ctx.stroke();
  ctx.restore();
}
