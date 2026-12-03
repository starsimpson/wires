// Celebrations for finishing a puzzle, with no words: balloons, confetti or
// a rainbow, taking turns.

const COLORS = ['#e63946', '#3a86ff', '#ffc93c', '#57b65d', '#b07cf0', '#ff8fab'];
export const KINDS = ['balloons', 'confetti', 'rainbow'];

export function makeParty(kind, W, H) {
  const p = { kind, age: 0, bits: [] };
  const rnd = (a, b) => a + Math.random() * (b - a);
  if (kind === 'balloons') {
    for (let i = 0; i < 14; i++) {
      p.bits.push({ x: rnd(60, W - 60), y: H + rnd(40, 400), sp: rnd(150, 260), sway: rnd(0, 6), r: rnd(30, 44), c: COLORS[i % COLORS.length] });
    }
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
  for (const b of p.bits) {
    if (p.kind === 'balloons') b.y -= b.sp * dt;
    else if (p.kind === 'confetti') { b.y += b.sp * dt; b.x += b.drift * dt; b.a += b.spin * dt; }
  }
}

export function drawParty(ctx, p, W, H) {
  const t = p.age;
  ctx.save();
  if (p.kind === 'balloons') {
    for (const b of p.bits) {
      const x = b.x + Math.sin(t * 2 + b.sway) * 14;
      // string
      ctx.strokeStyle = 'rgba(60,60,80,0.5)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, b.y + b.r * 1.2);
      ctx.quadraticCurveTo(x + Math.sin(t * 3 + b.sway) * 12, b.y + b.r * 1.9, x, b.y + b.r * 2.8); ctx.stroke();
      // balloon and its knot
      ctx.fillStyle = b.c;
      ctx.beginPath(); ctx.ellipse(x, b.y, b.r, b.r * 1.2, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x, b.y + b.r * 1.15); ctx.lineTo(x - 7, b.y + b.r * 1.32); ctx.lineTo(x + 7, b.y + b.r * 1.32); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.ellipse(x - b.r * 0.35, b.y - b.r * 0.45, b.r * 0.18, b.r * 0.3, -0.5, 0, Math.PI * 2); ctx.fill();
    }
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
