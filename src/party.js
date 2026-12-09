// Celebrations for finishing a puzzle, with no words: bubbles, confetti or
// a rainbow, taking turns. Bubbles pop when tapped, and some pop by
// themselves on the way up.

const COLORS = ['#e63946', '#3a86ff', '#ffc93c', '#57b65d', '#b07cf0', '#ff8fab'];
export const KINDS = ['bubbles', 'confetti', 'rainbow'];
const rnd = (a, b) => a + Math.random() * (b - a);

// ---- bubbles (here and in the party room) ----
export function newBubble(x, y, sp) {
  return { x, y, sp, r: rnd(28, 46), sway: rnd(0, 6), hue: rnd(0, 360), popAt: rnd(-40, 380) };
}
export const bubbleX = (b, t) => b.x + Math.sin(t * 1.6 + b.sway) * 18;
// Rise; any that reach their height pop by themselves.
export function riseBubbles(list, pops, dt, t) {
  for (const b of list) b.y -= b.sp * dt;
  for (let i = list.length - 1; i >= 0; i--) {
    if (list[i].y < list[i].popAt) { pops.push(...popBits(bubbleX(list[i], t), list[i].y, list[i].r)); list.splice(i, 1); }
  }
  for (const d of pops) { d.age += dt; d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 300 * dt; }
  for (let i = pops.length - 1; i >= 0; i--) if (pops[i].age > pops[i].life) pops.splice(i, 1);
}
// A tap on a bubble pops it. Returns true if one popped.
export function tapBubbles(list, pops, p, t) {
  for (let i = list.length - 1; i >= 0; i--) {
    const b = list[i], x = bubbleX(b, t);
    if (Math.hypot(p.x - x, p.y - b.y) < b.r * 1.3) { pops.push(...popBits(x, b.y, b.r)); list.splice(i, 1); return true; }
  }
  return false;
}
// A pop: a quick ring and a few drops flying out.
function popBits(x, y, r) {
  const out = [{ ring: true, x, y, r, vx: 0, vy: 0, age: 0, life: 0.25 }];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd(-0.2, 0.2), sp = rnd(140, 260);
    out.push({ x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: rnd(0.3, 0.5), r: rnd(3, 6) });
  }
  return out;
}
export function drawBubbles(ctx, list, pops, t) {
  ctx.save();
  for (const b of list) {
    const x = bubbleX(b, t), y = b.y, r = b.r * (1 + Math.sin(t * 3 + b.sway) * 0.04), h = b.hue + t * 40;
    const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.08)');
    g.addColorStop(0.7, `hsla(${h},90%,78%,0.14)`);
    g.addColorStop(1, `hsla(${h + 60},90%,65%,0.45)`);
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    const s = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    s.addColorStop(0, `hsla(${h},85%,62%,0.85)`);
    s.addColorStop(0.5, `hsla(${h + 120},85%,62%,0.85)`);
    s.addColorStop(1, `hsla(${h + 240},85%,62%,0.85)`);
    ctx.lineWidth = 2.5; ctx.strokeStyle = s; ctx.stroke();
    // shine
    ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = r * 0.13; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.7, Math.PI * 1.1, Math.PI * 1.4); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.arc(x + r * 0.38, y + r * 0.38, r * 0.08, 0, Math.PI * 2); ctx.fill();
  }
  for (const d of pops) {
    const k = d.age / d.life;
    if (d.ring) {
      ctx.lineWidth = 3 * (1 - k); ctx.strokeStyle = `rgba(150,190,230,${1 - k})`;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r * (1 + k * 0.5), 0, Math.PI * 2); ctx.stroke();
    } else {
      ctx.fillStyle = `rgba(150,195,235,${0.9 * (1 - k)})`;
      ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

export function makeParty(kind, W, H) {
  const p = { kind, age: 0, bits: [], pops: [] };
  if (kind === 'bubbles') {
    for (let i = 0; i < 22; i++) p.bits.push(newBubble(rnd(60, W - 60), H + rnd(40, 900), rnd(110, 170)));
  } else if (kind === 'confetti') {
    for (let i = 0; i < 170; i++) {
      p.bits.push({ x: rnd(0, W), y: rnd(-H, -10), sp: rnd(160, 320), spin: rnd(2, 9), a: rnd(0, 6), w: rnd(10, 18), h: rnd(6, 10), drift: rnd(-40, 40), c: COLORS[i % COLORS.length] });
    }
  } else {
    for (let i = 0; i < 24; i++) p.bits.push({ a: rnd(Math.PI, Math.PI * 2), d: rnd(0, 1), tw: rnd(0, 6) });
  }
  return p;
}

export function stepParty(p, dt) {
  p.age += dt;
  if (p.kind === 'bubbles') { riseBubbles(p.bits, p.pops, dt, p.age); return; }
  for (const b of p.bits) {
    if (p.kind === 'confetti') { b.y += b.sp * dt; b.x += b.drift * dt; b.a += b.spin * dt; }
  }
}
export const tapParty = (p, at) => p.kind === 'bubbles' && tapBubbles(p.bits, p.pops, at, p.age);

export function drawParty(ctx, p, W, H) {
  const t = p.age;
  ctx.save();
  if (p.kind === 'bubbles') {
    drawBubbles(ctx, p.bits, p.pops, t);
  } else if (p.kind === 'confetti') {
    for (const c of p.bits) {
      if (c.y > H + 20) continue;
      ctx.save();
      ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.scale(1, Math.cos(c.a * 1.7));
      ctx.fillStyle = c.c; ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }
  } else {
    // a rainbow grows across the room, with clouds at its ends
    const cx = W / 2, cy = H * 0.62, R = Math.min(W, H) * 0.55;
    const grow = Math.min(1, t / 1.1);
    const bands = ['#e63946', '#ff8c42', '#ffc93c', '#57b65d', '#3a86ff', '#7b5cc4'];
    ctx.lineWidth = 26; ctx.lineCap = 'butt';
    bands.forEach((c, i) => {
      ctx.strokeStyle = c;
      ctx.beginPath(); ctx.arc(cx, cy, R - i * 24, Math.PI, Math.PI + Math.PI * grow); ctx.stroke();
    });
    for (const s of p.bits) {
      if (s.a > Math.PI + Math.PI * grow) continue;
      const r = R - 60 + s.d * 160;
      const a = 0.5 + 0.5 * Math.sin(t * 6 + s.tw);
      ctx.fillStyle = `rgba(255,255,255,${a})`;
      star(ctx, cx + Math.cos(s.a) * r, cy + Math.sin(s.a) * r, 9);
    }
    for (const [x, show] of [[cx - R + 60, 1], [cx + R - 60, grow >= 1 ? 1 : 0]]) {
      if (!show) continue;
      ctx.fillStyle = '#ffffff';
      for (const [dx, dy, r] of [[-40, 10, 32], [0, -6, 42], [42, 10, 32], [0, 22, 30]]) {
        ctx.beginPath(); ctx.arc(x + dx, cy + dy, r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  ctx.restore();
}

function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath(); ctx.fill();
}
