// The buddy: a little spark creature who is "you" on the board. It zips to
// wherever a finger touches, rides on top of the part or wire end being
// carried, hops when something good happens, and shows how to do things
// when the game is teaching.

export const HOME = { x: 92, y: 708 };

export function makeBuddy() {
  return {
    x: HOME.x, y: HOME.y, vx: 0, vy: 0,
    target: { ...HOME }, look: null,
    hop: 0,        // counts down while hopping
    hopLen: 0.45, hopUp: 26, // how long and how high this hop is
    cheer: 0,      // counts down while cheering, arms up
    carry: false,  // arms down, holding something
    away: 0,       // seconds since the finger let go
    face: 1,       // 1 looking right, -1 left
  };
}

export function hop(b, big = false, up = 26) {
  if (b.hop > 0) return; // finish this one first, so it never jumps mid-air
  b.hop = b.hopLen = big ? 0.7 : 0.45; b.hopUp = up;
}
export function cheer(b, secs = 2.5) { b.cheer = secs; hop(b, true); }

// Move toward the target smoothly, slowing as it arrives, never springing
// past it. how: 'finger' keeps up with a finger, 'chase' follows the
// showing finger, and otherwise it strolls (home, slowly, after a while).
export function updateBuddy(b, dt, how) {
  if (!how) {
    b.away += dt;
    if (b.away > 4) b.target = { ...HOME };
  } else b.away = 0;
  const [rate, max] = how === 'finger' ? [16, 1400] : how === 'chase' ? [6, 650] : [2.2, 170];
  const dx = b.target.x - b.x, dy = b.target.y - b.y, d = Math.hypot(dx, dy);
  const step = Math.min(d, Math.min(max * dt, d * (1 - Math.exp(-rate * dt))));
  const nx = d ? b.x + (dx / d) * step : b.x, ny = d ? b.y + (dy / d) * step : b.y;
  b.vx = (nx - b.x) / Math.max(dt, 1e-3); b.vy = (ny - b.y) / Math.max(dt, 1e-3);
  b.x = nx; b.y = ny;
  if (Math.abs(b.vx) > 30) b.face = Math.sign(b.vx);
  b.hop = Math.max(0, b.hop - dt);
  b.cheer = Math.max(0, b.cheer - dt);
  if (b.cheer > 0 && b.hop === 0) hop(b, true);
}

export function drawBuddy(ctx, b, t, opts = {}) {
  const hopH = b.hop > 0 ? Math.sin((b.hop / b.hopLen) * Math.PI) * b.hopUp : 0;
  const bob = Math.sin(t * 3) * 2;
  const x = b.x, y = b.y - hopH + bob;
  const speed = Math.hypot(b.vx, b.vy);
  ctx.save();
  if (opts.ghost) ctx.globalAlpha *= 0.55;

  // a little motion trail when zipping
  if (speed > 500) {
    ctx.fillStyle = 'rgba(255,190,60,0.25)';
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath(); ctx.arc(x - b.vx * 0.012 * i, y - b.vy * 0.012 * i, 22 - i * 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // shadow on the ground when at home
  if (Math.abs(b.y - HOME.y) < 20) {
    ctx.fillStyle = 'rgba(0,0,0,0.15)';
    ctx.beginPath(); ctx.ellipse(b.x, HOME.y + 30, Math.max(6, 22 - hopH * 0.3), 6, 0, 0, Math.PI * 2); ctx.fill();
  }

  // legs
  ctx.strokeStyle = '#3a3f63'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  const kick = speed > 60 ? Math.sin(t * 20) * 6 : 0;
  ctx.beginPath(); ctx.moveTo(x - 9, y + 20); ctx.lineTo(x - 11 + kick, y + 32); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 9, y + 20); ctx.lineTo(x + 11 - kick, y + 32); ctx.stroke();

  // arms: up when cheering, down holding on when carrying, out otherwise
  const armUp = b.cheer > 0 || opts.armsUp;
  for (const s of [-1, 1]) {
    ctx.beginPath(); ctx.moveTo(x + s * 20, y + 2);
    if (armUp) ctx.lineTo(x + s * 34, y - 22 + Math.sin(t * 14 + s) * 4);
    else if (b.carry) ctx.lineTo(x + s * 30, y + 22);
    else ctx.lineTo(x + s * 32, y + 10 + Math.sin(t * 2 + s) * 2);
    ctx.stroke();
  }

  // antenna with a glowing tip, bent like a spark
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x + 5, y - 32); ctx.lineTo(x - 3, y - 38); ctx.lineTo(x + 2, y - 46); ctx.stroke();
  const glow = 0.6 + 0.4 * Math.sin(t * 5);
  ctx.fillStyle = `rgba(255,214,90,${0.35 * glow})`;
  ctx.beginPath(); ctx.arc(x + 2, y - 48, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff3b0';
  ctx.beginPath(); ctx.arc(x + 2, y - 48, 5, 0, Math.PI * 2); ctx.fill();

  // body
  const g = ctx.createRadialGradient(x - 8, y - 10, 4, x, y, 28);
  g.addColorStop(0, '#ffe08a'); g.addColorStop(1, '#ff9f1c');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, 25, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = '#d97a00'; ctx.stroke();

  // eyes look at something (a toy, the finger) or ahead
  const lk = b.look || { x: x + b.face * 100, y };
  const la = Math.atan2(lk.y - y, lk.x - x);
  const blink = (t % 3.7) < 0.12;
  for (const s of [-1, 1]) {
    const ex = x + s * 9, ey = y - 5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(ex, ey, 7.5, blink ? 1.5 : 9, 0, 0, Math.PI * 2); ctx.fill();
    if (!blink) {
      ctx.fillStyle = '#2a2e45';
      ctx.beginPath(); ctx.arc(ex + Math.cos(la) * 3, ey + Math.sin(la) * 4, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (opts.crown) {
    // a crown, for having done every puzzle
    ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#d99a00'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 20, y - 22); ctx.lineTo(x - 22, y - 42); ctx.lineTo(x - 10, y - 32); ctx.lineTo(x, y - 46);
    ctx.lineTo(x + 10, y - 32); ctx.lineTo(x + 22, y - 42); ctx.lineTo(x + 20, y - 22); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#e63946'; ctx.beginPath(); ctx.arc(x, y - 30, 3.5, 0, Math.PI * 2); ctx.fill();
  }
  // mouth: a big smile when cheering
  ctx.strokeStyle = '#7a3e00'; ctx.lineWidth = 3;
  ctx.beginPath();
  if (b.cheer > 0) { ctx.arc(x, y + 7, 7, 0.1, Math.PI - 0.1); ctx.fillStyle = '#7a3e00'; ctx.fill(); }
  else ctx.arc(x, y + 6, 6, 0.3, Math.PI - 0.3);
  ctx.stroke();
  ctx.restore();
}
