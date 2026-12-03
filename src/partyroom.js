// The party room: opened by finishing every puzzle, and open from then on.
// A trophy with all the stars on it, balloons to pop, and the nine toys
// bouncing along the floor; each toy plays a note when tapped.

import { ALL_TOYS } from './circuit.js';

const COLORS = ['#e63946', '#3a86ff', '#ffc93c', '#57b65d', '#b07cf0', '#ff8fab'];
export const TROPHY = { x: 500, y: 330 };
const toyX = (i) => 140 + i * 90;
const TOY_Y = 660;

export function makeRoom() {
  return { balloons: [], bits: [], next: 0, jumps: ALL_TOYS.map(() => 0), shine: 0 };
}

export function updateRoom(room, dt, W, H) {
  room.next -= dt;
  if (room.next <= 0) {
    room.next = 0.7 + Math.random() * 0.6;
    room.balloons.push({ x: 160 + Math.random() * (W - 220), y: H + 60, sp: 70 + Math.random() * 50, r: 30 + Math.random() * 12, c: COLORS[Math.floor(Math.random() * COLORS.length)], sway: Math.random() * 6 });
  }
  for (const b of room.balloons) b.y -= b.sp * dt;
  room.balloons = room.balloons.filter((b) => b.y > -120);
  for (const p of room.bits) { p.age += dt; p.vy += 600 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.spin * dt; }
  room.bits = room.bits.filter((p) => p.age < p.life);
  room.jumps = room.jumps.map((j) => Math.max(0, j - dt));
  room.shine = Math.max(0, room.shine - dt);
}

function burst(room, x, y, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 120 + Math.random() * 320;
    room.bits.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 150, a: 0, spin: 4 + Math.random() * 8, age: 0, life: 1 + Math.random() * 0.6, c: COLORS[i % COLORS.length] });
  }
}

// What a tap hit: 'balloon', a toy's number, 'trophy', or null.
export function tapRoom(room, p, t) {
  for (let i = room.balloons.length - 1; i >= 0; i--) {
    const b = room.balloons[i], x = b.x + Math.sin(t * 2 + b.sway) * 14;
    if (Math.hypot(p.x - x, p.y - b.y) < b.r * 1.3) {
      room.balloons.splice(i, 1);
      burst(room, x, b.y, 18);
      return 'balloon';
    }
  }
  for (let i = 0; i < ALL_TOYS.length; i++) {
    if (Math.hypot(p.x - toyX(i), p.y - (TOY_Y - 30)) < 48) { room.jumps[i] = 0.6; return i; }
  }
  if (Math.hypot(p.x - TROPHY.x, p.y - TROPHY.y) < 120) { room.shine = 1.2; burst(room, TROPHY.x, TROPHY.y - 80, 40); return 'trophy'; }
  return null;
}

export function drawRoom(ctx, room, t, stars, draw) {
  const { drawToy, starPath } = draw;
  // string lights along the top, blinking in turn
  ctx.strokeStyle = '#596273'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(0, 96);
  for (let x = 0; x <= 1000; x += 50) ctx.lineTo(x, 96 + Math.sin((x / 1000) * Math.PI * 6) * 10);
  ctx.stroke();
  for (let i = 0; i <= 20; i++) {
    const x = i * 50, y = 106 + Math.sin((x / 1000) * Math.PI * 6) * 10;
    const on = (Math.floor(t * 3) + i) % 3 === 0;
    ctx.fillStyle = COLORS[i % COLORS.length];
    ctx.globalAlpha = on ? 1 : 0.45;
    ctx.beginPath(); ctx.ellipse(x, y, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    if (on) { ctx.globalAlpha = 0.25; ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalAlpha = 1;
  }

  // the trophy, with a star for each puzzle on its base
  const { x, y } = TROPHY;
  const glow = 0.5 + 0.5 * Math.sin(t * 2) + room.shine;
  const g = ctx.createRadialGradient(x, y - 40, 10, x, y - 40, 190);
  g.addColorStop(0, `rgba(255,220,90,${0.35 * glow})`); g.addColorStop(1, 'rgba(255,220,90,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 40, 190, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 16; ctx.strokeStyle = '#e0a800';
  ctx.beginPath(); ctx.arc(x - 92, y - 70, 34, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + 92, y - 70, 34, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
  ctx.fillStyle = '#ffc93c';
  ctx.beginPath(); ctx.moveTo(x - 100, y - 120); ctx.lineTo(x + 100, y - 120);
  ctx.quadraticCurveTo(x + 100, y + 10, x, y + 20); ctx.quadraticCurveTo(x - 100, y + 10, x - 100, y - 120);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.beginPath(); ctx.ellipse(x - 50, y - 70, 14, 38, 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e0a800';
  ctx.fillRect(x - 16, y + 18, 32, 50);
  ctx.beginPath(); ctx.moveTo(x - 110, y + 120); ctx.lineTo(x - 80, y + 64); ctx.lineTo(x + 80, y + 64); ctx.lineTo(x + 110, y + 120); ctx.closePath(); ctx.fill();
  starPath(ctx, x, y - 55, 40); ctx.fillStyle = '#fff3b0'; ctx.fill();
  for (let i = 0; i < stars; i++) {
    const sx = x - 80 + (i % 5) * 40, sy = i < 5 ? y + 84 : y + 106;
    starPath(ctx, sx, sy, 10); ctx.fillStyle = '#ffffff'; ctx.fill();
  }

  // the toys bounce along the floor in time
  ALL_TOYS.forEach((toy, i) => {
    const beat = Math.abs(Math.sin(t * 3 + i * 0.7)) * 22;
    const jump = room.jumps[i] > 0 ? Math.sin((room.jumps[i] / 0.6) * Math.PI) * 120 : 0;
    drawToy(ctx, toy, toyX(i), TOY_Y - 30 - beat - jump, 30);
  });

  for (const b of room.balloons) {
    const bx = b.x + Math.sin(t * 2 + b.sway) * 14;
    ctx.strokeStyle = 'rgba(60,60,80,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(bx, b.y + b.r * 1.2); ctx.quadraticCurveTo(bx + 10, b.y + b.r * 2, bx, b.y + b.r * 2.8); ctx.stroke();
    ctx.fillStyle = b.c;
    ctx.beginPath(); ctx.ellipse(bx, b.y, b.r, b.r * 1.2, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(bx, b.y + b.r * 1.15); ctx.lineTo(bx - 7, b.y + b.r * 1.32); ctx.lineTo(bx + 7, b.y + b.r * 1.32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath(); ctx.ellipse(bx - b.r * 0.35, b.y - b.r * 0.45, b.r * 0.18, b.r * 0.3, -0.5, 0, Math.PI * 2); ctx.fill();
  }
  for (const p of room.bits) {
    ctx.save(); ctx.globalAlpha = Math.max(0, 1 - p.age / p.life);
    ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  }
}
