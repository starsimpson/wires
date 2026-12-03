// Drawing the workshop, parts, wires and toys, in board units (1000 × 750).
import { KINDS, inputPort, outputPort, ALL_TOYS } from './circuit.js';

export const W = 1000;
export const H = 750;
export const BELT_Y = 650;       // middle of the belt
export const SPOT_X = 650;       // where toys stop to be looked at
export const BASKET = { x: 880, y: 600 };
export const CARD = { x: 725, y: 75, w: 255, h: 180 };
export const SHELF = { x: 10, y: 80, w: 220, h: 530 };

const TOY_COLORS = { red: '#e63946', blue: '#3a86ff', yellow: '#ffc93c' };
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

export function drawBasket(ctx, toys) {
  const { x, y } = BASKET;
  toys.slice(-7).forEach((t, i) => drawToy(ctx, t, x - 50 + (i % 4) * 32, y - 18 - Math.floor(i / 4) * 26, 18));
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
      ctx.beginPath(); ctx.arc(x, y, 30, 0, Math.PI * 2);
      ctx.fillStyle = part.pressed ? '#57d163' : '#d9534f';
      ctx.fill();
      ctx.lineWidth = 6; ctx.strokeStyle = part.pressed ? '#c8f7cc' : '#8c2b28'; ctx.stroke();
      break;
    }
    case 'eye': {
      // A matcher: its window shows the one thing it matches. A colour is a
      // blob of paint; a shape is a hole cut in a board, like a shape
      // sorter. When the toy in front fits, the toy shows in the window.
      const see = part.see || {};
      if (part.out) { ctx.shadowColor = 'rgba(255,200,60,0.9)'; ctx.shadowBlur = 24; ctx.shadowOffsetY = 0; }
      fillR(ctx, left, top, k.w, k.h, 20, part.out ? '#ffc93c' : '#596273');
      ctx.shadowColor = 'transparent';
      const wx = left + 11, wy = top + 11, ww = k.w - 22;
      if (see.shape) {
        fillR(ctx, wx, wy, ww, ww, 12, '#e0b77a');
        ctx.fillStyle = 'rgba(120,80,30,0.25)';
        for (let i = 1; i < 4; i++) ctx.fillRect(wx + 4, wy + i * ww / 4, ww - 8, 2);
        shapePath(ctx, see.shape, x, y, 24);
        ctx.fillStyle = '#3b2a1a'; ctx.fill();
      } else {
        fillR(ctx, wx, wy, ww, ww, 12, '#ffffff');
        if (see.color) {
          ctx.fillStyle = TOY_COLORS[see.color];
          ctx.beginPath();
          for (let i = 0; i <= 16; i++) {
            const a = (i / 16) * Math.PI * 2, r = 26 + (i % 2 ? 4 : -2) + Math.sin(i * 2.3) * 3;
            if (i) ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); else ctx.moveTo(x + r, y);
          }
          ctx.closePath(); ctx.fill();
          ctx.beginPath(); ctx.arc(x + 22, y + 28, 5, 0, Math.PI * 2); ctx.fill();
        } else {
          ctx.setLineDash([6, 6]); ctx.lineWidth = 4; ctx.strokeStyle = '#9aa3ad';
          ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
        }
      }
      if (part.out && opts.toy) drawToy(ctx, opts.toy, x, y, 24);
      break;
    }
    case 'and':
    case 'or':
    case 'xor':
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
      } else if (part.kind === 'not') {
        ctx.moveTo(xL, t0); ctx.lineTo(xR - 18, y); ctx.lineTo(xL, b0); ctx.closePath();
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
      // memory: a big light that stays as it was left. Green input turns
      // it on, red input turns it off.
      fillR(ctx, left, top, k.w, k.h, 18, '#596273');
      ctx.shadowColor = 'transparent';
      const on = !!part.memory;
      if (on) {
        const g = ctx.createRadialGradient(x + 8, y, 6, x + 8, y, 50);
        g.addColorStop(0, 'rgba(255,230,120,0.9)'); g.addColorStop(1, 'rgba(255,230,120,0)');
        ctx.fillStyle = g; ctx.fillRect(left, top, k.w, k.h);
      }
      ctx.beginPath(); ctx.arc(x + 10, y, 30, 0, Math.PI * 2);
      ctx.fillStyle = on ? '#ffe066' : '#3a3f4a'; ctx.fill();
      ctx.lineWidth = 5; ctx.strokeStyle = on ? '#f4a300' : '#2a2e36'; ctx.stroke();
      // a pin through it: it stays put
      ctx.fillStyle = '#d9dee5';
      ctx.beginPath(); ctx.arc(x + 10, y - 30, 7, 0, Math.PI * 2); ctx.fill();
      [['#57d163', 0], ['#e5534b', 1]].forEach(([c, slot]) => {
        const p = inputPort(part, slot);
        ctx.beginPath(); ctx.arc(p.x + 34, p.y, 11, 0, Math.PI * 2);
        ctx.fillStyle = c; ctx.fill();
        ctx.lineWidth = 3; ctx.strokeStyle = ins[slot] ? '#fff3b0' : 'rgba(0,0,0,0.3)'; ctx.stroke();
      });
      break;
    }
    case 'clock': {
      ctx.beginPath(); ctx.arc(x, y, 46, 0, Math.PI * 2);
      ctx.fillStyle = part.out ? '#fff3c4' : '#ffffff'; ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = 7; ctx.strokeStyle = part.out ? '#ff9f1c' : '#596273'; ctx.stroke();
      ctx.fillStyle = '#596273';
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 36, y + Math.sin(a) * 36, i % 3 ? 2.5 : 4.5, 0, Math.PI * 2); ctx.fill();
      }
      const a = t * Math.PI - Math.PI / 2;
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
      ctx.fillStyle = part.out ? '#57d163' : '#1f3f55'; ctx.fill();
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

// The goal card. For catching: all nine toys, the ones to catch bright
// and ringed. For the lamp puzzles: a little picture of what should happen.
export function drawGoalCard(ctx, puzzle, progress, t) {
  const c = CARD;
  fillR(ctx, c.x, c.y, c.w, c.h, 18, '#ffffff');
  ctx.lineWidth = 4; ctx.strokeStyle = '#c9d3dc'; rrect(ctx, c.x, c.y, c.w, c.h, 18); ctx.stroke();
  const g = puzzle.goal;
  if (typeof g === 'function') {
    ALL_TOYS.forEach((toy, i) => {
      const x = c.x + 52 + (i % 3) * 76, y = c.y + 34 + Math.floor(i / 3) * 56;
      const want = g(toy);
      if (want) {
        ctx.beginPath(); ctx.arc(x, y, 24, 0, Math.PI * 2);
        ctx.fillStyle = '#d8f5da'; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#57b65d'; ctx.stroke();
      }
      drawToy(ctx, toy, x, y, 15, want ? 1 : 0.18);
    });
  } else {
    ctx.save();
    rrect(ctx, c.x, c.y, c.w, c.h, 18);
    ctx.clip();
    ctx.translate(c.x + c.w / 2, c.y + c.h / 2);
    ctx.scale(0.5, 0.5);
    const lamp = { kind: 'lamp', x: 140, y: 10, out: true };
    if (g === 'lamp') {
      const sw = { kind: 'switch', x: -150, y: 10, pressed: true, out: true };
      drawWire(ctx, outputPort(sw), inputPort(lamp, 0), true, t);
      drawPart(ctx, sw, [], t);
    } else if (g === 'blink') {
      lamp.out = Math.floor(t * 1.5) % 2 === 0;
      drawWire(ctx, { x: -200, y: 10 }, inputPort(lamp, 0), lamp.out, t);
    } else {
      // remember: a red toy goes by, and the lamp stays lit afterwards
      drawToy(ctx, { color: 'red', shape: 'ball' }, -170, 10, 40, 0.5 + 0.5 * Math.abs(Math.sin(t)));
      ctx.fillStyle = '#9aa3ad';
      ctx.beginPath(); ctx.moveTo(-90, -10); ctx.lineTo(-40, 10); ctx.lineTo(-90, 30); ctx.closePath(); ctx.fill();
    }
    drawPart(ctx, lamp, [lamp.out], t);
    ctx.restore();
  }
  // how far along: 0..1 shown as three stars
  for (let i = 0; i < 3; i++) {
    const x = c.x + c.w / 2 + (i - 1) * 34, y = c.y + c.h + 22;
    starPath(ctx, x, y, 14);
    ctx.fillStyle = i < Math.floor(progress * 3 + 1e-6) ? '#ffc93c' : 'rgba(255,255,255,0.8)';
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,90,40,0.5)'; ctx.stroke();
  }
}

// Buttons along the top: the puzzles, then puzzles made in the maker,
// then the maker and the workbench at the right.
export function topButtons(count, custom) {
  const out = [];
  for (let i = 0; i < count; i++) out.push({ key: i, x: 44 + i * 54, y: 34, r: 22 });
  for (let i = 0; i < custom; i++) out.push({ key: `c${i}`, x: 44 + (count + i) * 54 + 10, y: 34, r: 22 });
  out.push({ key: 'maker', x: W - 128, y: 34, r: 27 });
  out.push({ key: 'bench', x: W - 56, y: 34, r: 27 });
  return out;
}

export function drawTop(ctx, current, done, custom) {
  for (const b of topButtons(done.length, custom)) {
    const on = b.key === current;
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

export function drawShelf(ctx, slots, t, unlimited) {
  const cells = shelfCells(slots);
  const cols = slots.length > 6 ? 2 : 1;
  const w = cols === 1 ? 140 : SHELF.w;
  fillR(ctx, SHELF.x, SHELF.y, w, SHELF.h, 18, 'rgba(255,255,255,0.75)');
  // wooden shelf boards
  ctx.fillStyle = '#c9a477';
  for (const c of cells) ctx.fillRect(c.x - 52, c.y + 34, 104, 6);
  for (const c of cells) {
    ctx.save();
    ctx.globalAlpha = c.count ? 1 : 0.25;
    ctx.translate(c.x, c.y); ctx.scale(c.scale, c.scale); ctx.translate(-c.x, -c.y);
    drawPart(ctx, { ...c.item, x: c.x, y: c.y, out: false }, [false, false], t);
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
  fillR(ctx, MAKER.x - 20, MAKER.y - 20, MAKER.cell * 3 + 40, MAKER.cell * 3 + 40, 24, '#ffffff');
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
