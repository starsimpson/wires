// Drawing the workshop, parts, wires and toys, in board units (1000 × 750).
import { KINDS, inputPort, outputPort, ALL_TOYS } from './circuit.js';

export const W = 1000;
export const H = 750;
export const BELT_Y = 650;       // middle of the belt
export const SPOT_X = 650;       // where toys stop to be looked at
export const BASKET = { x: 880, y: 600 };
export const CARD = { x: 20, y: 70, w: 260, h: 190 };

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
      ctx.beginPath(); ctx.arc(x, y, 48, 0, Math.PI * 2);
      ctx.fillStyle = part.out ? '#fff6c7' : '#ffffff';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = part.out ? 8 : 5;
      ctx.strokeStyle = part.out ? '#ffc93c' : '#596273';
      ctx.stroke();
      // the iris shows what this eye looks for
      const see = part.see || {};
      const look = Math.atan2(BELT_Y - y, SPOT_X - x);
      const ix = x + Math.cos(look) * 12, iy = y + Math.sin(look) * 12;
      ctx.beginPath(); ctx.arc(ix, iy, 27, 0, Math.PI * 2);
      if (see.color) ctx.fillStyle = TOY_COLORS[see.color];
      else if (see.shape) ctx.fillStyle = '#3a3f63';
      else {
        const g = ctx.createConicGradient ? ctx.createConicGradient(0, ix, iy) : null;
        if (g) { g.addColorStop(0, '#e63946'); g.addColorStop(0.33, '#ffc93c'); g.addColorStop(0.66, '#3a86ff'); g.addColorStop(1, '#e63946'); ctx.fillStyle = g; }
        else ctx.fillStyle = '#8e5cc4';
      }
      ctx.fill();
      if (see.shape) { shapePath(ctx, see.shape, ix, iy, 13); ctx.fillStyle = '#ffffff'; ctx.fill(); }
      else { ctx.beginPath(); ctx.arc(ix, iy, 10, 0, Math.PI * 2); ctx.fillStyle = '#1d1f2e'; ctx.fill(); }
      break;
    }
    case 'and':
    case 'or':
    case 'not': {
      fillR(ctx, left, top, k.w, k.h, 20, part.out ? '#ffb347' : '#7d8ba1');
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${part.kind === 'not' ? 34 : 38}px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(part.kind.toUpperCase(), x + 4, y + 2);
      // little lights by each input
      ins.forEach((on, slot) => {
        const p = inputPort(part, slot);
        ctx.beginPath(); ctx.arc(p.x + 30, p.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = on ? '#fff3b0' : 'rgba(0,0,0,0.25)'; ctx.fill();
      });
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

// The goal: all nine toys, with the ones to catch shown bright and ringed.
export function drawGoalCard(ctx, puzzle, caught, need, t) {
  const c = CARD;
  fillR(ctx, c.x, c.y, c.w, c.h, 18, '#ffffff');
  ctx.lineWidth = 4; ctx.strokeStyle = '#c9d3dc'; rrect(ctx, c.x, c.y, c.w, c.h, 18); ctx.stroke();
  if (puzzle.lamp) {
    // a little picture of the answer's effect: switch on, wire glowing, lamp lit
    ctx.save();
    rrect(ctx, c.x, c.y, c.w, c.h, 18);
    ctx.clip();
    ctx.translate(c.x + c.w / 2, c.y + c.h / 2 + 8);
    ctx.scale(0.55, 0.55);
    const sw = { kind: 'switch', x: -150, y: 0, pressed: true, out: true };
    const lamp = { kind: 'lamp', x: 150, y: 0, out: true };
    drawWire(ctx, outputPort(sw), inputPort(lamp, 0), true, t);
    drawPart(ctx, sw, [], t);
    drawPart(ctx, lamp, [true], t);
    ctx.restore();
  } else {
    ALL_TOYS.forEach((toy, i) => {
      const x = c.x + 52 + (i % 3) * 78, y = c.y + 36 + Math.floor(i / 3) * 50;
      const want = puzzle.goal(toy);
      if (want) {
        ctx.beginPath(); ctx.arc(x, y, 23, 0, Math.PI * 2);
        ctx.fillStyle = '#d8f5da'; ctx.fill();
        ctx.lineWidth = 4; ctx.strokeStyle = '#57b65d'; ctx.stroke();
      }
      drawToy(ctx, toy, x, y, 15, want ? 1 : 0.18);
    });
  }
  // how many caught so far
  for (let i = 0; i < need; i++) {
    const x = c.x + c.w / 2 + (i - (need - 1) / 2) * 34, y = c.y + c.h + 22;
    starPath(ctx, x, y, 14);
    ctx.fillStyle = i < caught ? '#ffc93c' : 'rgba(255,255,255,0.8)';
    ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,90,40,0.5)'; ctx.stroke();
  }
}

// Puzzle buttons along the top, and the workbench at the right.
export function topButtons(count) {
  const out = [];
  const size = 46, gap = 14;
  const x0 = W / 2 - ((count - 1) * (size + gap)) / 2;
  for (let i = 0; i < count; i++) out.push({ i, x: x0 + i * (size + gap), y: 34, r: size / 2 });
  out.push({ i: 'bench', x: W - 60, y: 34, r: 28 });
  return out;
}

export function drawTop(ctx, current, done) {
  const btns = topButtons(done.length);
  for (const b of btns) {
    const on = b.i === current;
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fillStyle = on ? '#3a3f63' : b.i === 'bench' ? '#ffe8b3' : '#ffffff';
    ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = '#9aa3ad'; ctx.stroke();
    if (b.i === 'bench') {
      // a little toolbox
      fillR(ctx, b.x - 16, b.y - 6, 32, 20, 4, on ? '#ffc93c' : '#d9534f');
      ctx.strokeStyle = on ? '#ffc93c' : '#d9534f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(b.x - 7, b.y - 6); ctx.lineTo(b.x - 7, b.y - 13); ctx.lineTo(b.x + 7, b.y - 13); ctx.lineTo(b.x + 7, b.y - 6); ctx.stroke();
    } else if (done[b.i]) {
      starPath(ctx, b.x, b.y, 16); ctx.fillStyle = '#ffc93c'; ctx.fill();
    } else {
      ctx.fillStyle = on ? '#ffffff' : '#596273';
      ctx.font = `800 24px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(b.i + 1), b.x, b.y + 1);
    }
  }
}
