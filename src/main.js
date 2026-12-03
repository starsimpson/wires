// Wires: join parts with wires to build machines that sort toys.
import { KINDS, inputPort, outputPort, tick, connect, inputsOf, makeMachine, ALL_TOYS } from './circuit.js';
import { PUZZLES, GRABBER, TRAY, EYE_CYCLE } from './puzzles.js';
import {
  W, H, BELT_Y, SPOT_X, BASKET, CARD, drawWorkshop, drawBasket, drawWire, wirePoints, bezier,
  drawPart, drawSight, drawArm, drawGoalCard, drawTop, topButtons, drawToy, starPath, rrect,
} from './draw.js';
import * as sound from './sound.js';

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');

// ---- screen layout --------------------------------------------------------
let cw = 0, ch = 0, dpr = 1, scale = 1, ox = 0, oy = 0;
function resize() {
  dpr = Math.min(2, window.devicePixelRatio || 1);
  cw = window.innerWidth;
  ch = window.innerHeight;
  canvas.width = Math.round(cw * dpr);
  canvas.height = Math.round(ch * dpr);
  canvas.style.width = cw + 'px';
  canvas.style.height = ch + 'px';
  scale = Math.min(cw / W, ch / H);
  ox = (cw - W * scale) / 2;
  oy = (ch - H * scale) / 2;
}
window.addEventListener('resize', resize);
resize();

// ---- saved progress -----------------------------------------------------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } },
};
const done = store.get('wires-done', PUZZLES.map(() => false));
while (done.length < PUZZLES.length) done.push(false);

// ---- the current puzzle (or the free workbench) -------------------------
const NEED = 3; // catches to finish a puzzle
let mode = 0;   // puzzle index, or 'bench'
let puzzle = null;
let machine = null;
let toys = [];
let basket = [];
let caught = 0;
let finished = false;
let lampTime = 0;
let arm = null;
let nextId = 1;
let time = 0;
let beltShift = 0;
let spawnIn = 0;
let bellIn = 0;
const sparks = [];
let celebrate = 0;

function hasBelt() { return mode === 'bench' || !puzzle.lamp; }

function load(m) {
  mode = m;
  toys = []; basket = []; caught = 0; finished = false; lampTime = 0; arm = null; spawnIn = 0.3; celebrate = 0;
  sparks.length = 0;
  if (m === 'bench') {
    puzzle = null;
    const saved = store.get('wires-bench', null);
    machine = makeMachine(saved ? saved.parts : [GRABBER], saved ? saved.wires : []);
    machine.parts.forEach((p) => { p.out = false; if (p.id === 'grab') Object.assign(p, GRABBER); });
    nextId = 1 + Math.max(0, ...machine.parts.map((p) => +String(p.id).replace(/\D/g, '') || 0));
  } else {
    puzzle = PUZZLES[m];
    machine = makeMachine([...puzzle.parts, ...(puzzle.lamp ? [] : [GRABBER])]);
    for (const id of puzzle.press || []) machine.parts.find((p) => p.id === id).pressed = true;
  }
}

function saveBench() {
  if (mode !== 'bench') return;
  store.set('wires-bench', {
    parts: machine.parts.map(({ id, kind, x, y, see, pressed }) => ({ id, kind, x, y, see, pressed })),
    wires: machine.wires,
  });
}

const grabber = () => machine.parts.find((p) => p.id === 'grab');
const partById = (id) => machine.parts.find((p) => p.id === id);
const toyAtSpot = () => toys.find((t) => t.state === 'look') || null;

// ---- toys on the belt -----------------------------------------------------
function newToy() {
  let pool = ALL_TOYS;
  if (puzzle && puzzle.goal) {
    // about half the toys are ones to catch, so there's always something to do
    const want = ALL_TOYS.filter((t) => puzzle.goal(t));
    const other = ALL_TOYS.filter((t) => !puzzle.goal(t));
    pool = other.length && Math.random() < 0.5 ? other : want;
  }
  const t = pool[Math.floor(Math.random() * pool.length)];
  return { ...t, x: -40, y: BELT_Y - 32, state: 'belt', looked: false, wait: 0 };
}

const SPEED = 170;
const LOOK = 2.2; // seconds each toy waits in front of the eyes
function moveToys(dt) {
  beltShift += SPEED * dt;
  spawnIn -= dt;
  const first = toys.filter((t) => t.state === 'belt' || t.state === 'look').reduce((m, t) => Math.min(m, t.x), Infinity);
  if (spawnIn <= 0 && first > 60) { toys.push(newToy()); spawnIn = 2.4; }
  // front to back, so each toy can see the one ahead
  const onBelt = toys.filter((t) => t.state === 'belt' || t.state === 'look').sort((a, b) => b.x - a.x);
  let ahead = Infinity;
  for (const t of onBelt) {
    if (t.state === 'look') {
      t.wait -= dt;
      if (t.wait <= 0 && !(arm && arm.toy === t)) { t.state = 'belt'; t.looked = true; }
    } else {
      let nx = Math.min(t.x + SPEED * dt, ahead - 80);
      if (!t.looked && t.x <= SPOT_X && nx >= SPOT_X) { nx = SPOT_X; t.state = 'look'; t.wait = LOOK; }
      t.x = Math.max(t.x, nx);
    }
    ahead = t.x;
  }
  for (const t of toys) {
    if (t.state === 'hop') {
      t.hop += dt / 0.6;
      const p = Math.min(1, t.hop);
      t.x = BASKET.x - 40 + (780 - (BASKET.x - 40)) * p;
      t.y = BASKET.y - 30 + (BELT_Y - 32 - (BASKET.y - 30)) * p - Math.sin(p * Math.PI) * 120;
      if (p >= 1) { t.state = 'belt'; t.looked = true; t.y = BELT_Y - 32; }
    }
  }
  toys = toys.filter((t) => t.x < W + 60);
}

// ---- the grabber's arm ------------------------------------------------------
const REST = { x: SPOT_X, y: 545 };
const DOWN = { x: SPOT_X, y: BELT_Y - 20 };
const DROP = { x: BASKET.x, y: BASKET.y - 70 };
function lerp(a, b, p) { return { x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p }; }

function moveArm(dt) {
  const g = grabber();
  if (!g) return;
  const spot = toyAtSpot();
  // give the eyes and gates a moment to see the toy before the claw moves
  const looked = spot && spot.wait < LOOK - 0.5;
  if (!arm && g.out && looked) arm = { phase: 'down', p: 0, toy: spot };
  if (!arm) return;
  const len = { down: 0.25, carry: 0.55, back: 0.35 }[arm.phase];
  arm.p += dt / len;
  if (arm.p < 1) return;
  arm.p = 0;
  if (arm.phase === 'down') { arm.phase = 'carry'; arm.toy.state = 'held'; }
  else if (arm.phase === 'carry') { arm.phase = 'back'; drop(arm.toy); }
  else arm = null;
}

function armPos() {
  if (!arm) return { ...REST, closed: false };
  const e = arm.p * arm.p * (3 - 2 * arm.p);
  if (arm.phase === 'down') return { ...lerp(REST, DOWN, e), closed: false };
  if (arm.phase === 'carry') {
    const q = lerp(DOWN, DROP, e);
    q.y -= Math.sin(e * Math.PI) * 60;
    return { ...q, closed: true };
  }
  return { ...lerp(DROP, REST, e), closed: false };
}

function drop(toy) {
  toys = toys.filter((t) => t !== toy);
  if (puzzle && !puzzle.goal(toy)) {
    // not one of these: it hops back out onto the belt, no harm done
    sound.boing();
    toys.push({ ...toy, state: 'hop', hop: 0, x: BASKET.x, y: BASKET.y - 30 });
    return;
  }
  basket.push(toy);
  sound.ding();
  burst(BASKET.x, BASKET.y - 40, 12, ['#ffc93c', '#ffffff']);
  if (puzzle && !finished) {
    caught++;
    if (caught >= NEED) win();
  }
}

function win() {
  finished = true;
  celebrate = 0;
  done[mode] = true;
  store.set('wires-done', done);
  sound.yay();
  burst(W / 2, H / 2 - 60, 80, ['#ffc93c', '#e63946', '#3a86ff', '#57b65d', '#ffffff']);
}

function burst(x, y, n, colors) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 100 + Math.random() * 380;
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200, age: 0, life: 1 + Math.random(), r: 7 + Math.random() * 9, c: colors[i % colors.length] });
  }
}

// ---- update -------------------------------------------------------------------
let tickIn = 0;
function update(dt) {
  time += dt;
  celebrate += dt;
  tickIn -= dt;
  if (tickIn <= 0) { tick(machine, toyAtSpot()); tickIn = 0.06; }
  if (hasBelt()) { moveToys(dt); moveArm(dt); }
  if (puzzle && puzzle.lamp && !finished) {
    const lamp = machine.parts.find((p) => p.kind === 'lamp');
    lampTime = lamp.out ? lampTime + dt : 0;
    if (lampTime > 0.6) win();
  }
  const ringing = machine.parts.some((p) => p.kind === 'bell' && p.out);
  bellIn -= dt;
  if (ringing && bellIn <= 0) { sound.bell(); bellIn = 0.45; }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.age += dt; s.vy += 500 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.age > s.life) sparks.splice(i, 1);
  }
}

// ---- touch ------------------------------------------------------------------------
const TRAY_X = 62;
const trayItems = () => TRAY.map((t, i) => ({ ...t, x: TRAY_X, y: 125 + i * 68 }));
const NEXT = { x: W / 2, y: H / 2 + 40, r: 70 };
let drag = null; // { type: 'wire'|'part', ... }

function toBoard(e) { return { x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale }; }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function hitPart(p) {
  for (let i = machine.parts.length - 1; i >= 0; i--) {
    const q = machine.parts[i], k = KINDS[q.kind];
    if (Math.abs(p.x - q.x) < k.w / 2 + 6 && Math.abs(p.y - q.y) < k.h / 2 + 6) return q;
  }
  return null;
}

function nearestPort(p, want, max = 44) {
  let best = null, bd = max;
  for (const q of machine.parts) {
    const k = KINDS[q.kind];
    if (want !== 'in' && k.output) {
      const d = dist(p, outputPort(q));
      if (d < bd) { bd = d; best = { part: q, kind: 'out' }; }
    }
    if (want !== 'out') for (let s = 0; s < k.inputs; s++) {
      const d = dist(p, inputPort(q, s));
      if (d < bd) { bd = d; best = { part: q, kind: 'in', slot: s }; }
    }
  }
  return best;
}

function hitWire(p) {
  for (const w of machine.wires) {
    const a = partById(w.from), b = partById(w.to);
    const pts = wirePoints(outputPort(a), inputPort(b, w.slot));
    for (let i = 0; i <= 30; i++) if (dist(p, bezier(pts, i / 30)) < 22) return w;
  }
  return null;
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.wake();
  // One finger at a time. A drag whose finger-up never arrived (it can get
  // lost to a system gesture) is dropped here so the board never gets stuck.
  if (drag) { drag = null; saveBench(); }
  const p = toBoard(e);

  for (const b of topButtons(PUZZLES.length)) {
    if (dist(p, b) < b.r + 8) { if (b.i !== mode) { saveBench(); load(b.i); sound.click(); } return; }
  }
  if (finished && dist(p, NEXT) < NEXT.r + 10) {
    load(mode + 1 < PUZZLES.length ? mode + 1 : 'bench');
    sound.click();
    return;
  }
  if (mode === 'bench' && p.x < TRAY_X + 55 && p.y > 90 && p.y < 610) {
    const item = trayItems().reduce((m, t) => (Math.abs(t.y - p.y) < Math.abs(m.y - p.y) ? t : m));
    const part = { id: `b${nextId++}`, kind: item.kind, x: p.x, y: p.y, out: false, pressed: false, see: item.see && { ...item.see } };
    machine.parts.push(part);
    drag = { type: 'part', part, dx: 0, dy: 0, moved: true, id: e.pointerId, isNew: true };
    canvas.setPointerCapture?.(e.pointerId);
    sound.click();
    return;
  }
  const port = nearestPort(p);
  if (port) {
    if (port.kind === 'out') {
      drag = { type: 'wire', from: port.part.id, at: p, id: e.pointerId };
    } else {
      const w = machine.wires.find((w) => w.to === port.part.id && w.slot === port.slot);
      if (w) {
        // pick up the end of an existing wire to move it somewhere else
        machine.wires = machine.wires.filter((x) => x !== w);
        drag = { type: 'wire', from: w.from, at: p, id: e.pointerId };
      } else {
        drag = { type: 'wire', to: port.part.id, slot: port.slot, at: p, id: e.pointerId };
      }
    }
    canvas.setPointerCapture?.(e.pointerId);
    return;
  }
  const part = hitPart(p);
  if (part) {
    drag = { type: 'part', part, dx: p.x - part.x, dy: p.y - part.y, start: p, moved: false, id: e.pointerId };
    canvas.setPointerCapture?.(e.pointerId);
    return;
  }
  const w = hitWire(p);
  if (w) {
    machine.wires = machine.wires.filter((x) => x !== w);
    sound.snip();
    saveBench();
  }
});

canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const p = toBoard(e);
  if (drag.type === 'wire') { drag.at = p; return; }
  if (!drag.moved && dist(p, drag.start) < 12) return;
  if (drag.part.fixed) return;
  drag.moved = true;
  const k = KINDS[drag.part.kind];
  drag.part.x = Math.max(k.w / 2 + 20, Math.min(W - k.w / 2 - 20, p.x - drag.dx));
  drag.part.y = Math.max(k.h / 2 + 70, Math.min(600 - k.h / 2, p.y - drag.dy));
});

function endDrag(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (d.type === 'wire') {
    const p = toBoard(e);
    let ok = false;
    if (d.from) {
      const t = nearestPort(p, 'in', 60);
      if (t) ok = connect(machine, d.from, t.part.id, t.slot);
    } else {
      const t = nearestPort(p, 'out', 60);
      if (t) ok = connect(machine, t.part.id, d.to, d.slot);
    }
    if (ok) sound.snap();
  } else if (!d.moved) {
    // a tap on a part
    if (d.part.kind === 'switch') { d.part.pressed = !d.part.pressed; sound.click(); }
    else if (d.part.kind === 'eye' && mode === 'bench') {
      const i = EYE_CYCLE.findIndex((s) => JSON.stringify(s) === JSON.stringify(d.part.see || {}));
      d.part.see = { ...EYE_CYCLE[(i + 1) % EYE_CYCLE.length] };
      sound.click();
    }
  } else if (mode === 'bench' && d.part.x - KINDS[d.part.kind].w / 2 < TRAY_X + 40 && !d.part.fixed) {
    // dropped back on the tray: put it away
    machine.parts = machine.parts.filter((p) => p !== d.part);
    machine.wires = machine.wires.filter((w) => w.from !== d.part.id && w.to !== d.part.id);
    sound.snip();
  }
  saveBench();
}
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, endDrag);
for (const ev of ['gesturestart', 'contextmenu', 'touchmove']) {
  document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
}

// ---- drawing ----------------------------------------------------------------------
function draw() {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  // wall above, floor below, so a tall screen still looks like one room
  ctx.fillStyle = '#e6eef2';
  ctx.fillRect(0, 0, cw, oy + 610 * scale);
  ctx.fillStyle = '#c9b79c';
  ctx.fillRect(0, oy + 610 * scale, cw, ch);
  ctx.save();
  ctx.translate(ox, oy);
  ctx.scale(scale, scale);
  ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();

  drawWorkshop(ctx, beltShift, hasBelt());
  if (hasBelt()) drawBasket(ctx, basket);

  if (mode === 'bench') {
    fillPanel(10, 90, 105, 520);
    for (const t of trayItems()) {
      ctx.save();
      ctx.translate(t.x, t.y); ctx.scale(0.5, 0.5); ctx.translate(-t.x, -t.y);
      drawPart(ctx, { ...t, out: false }, [false, false], time);
      ctx.restore();
    }
  } else {
    drawGoalCard(ctx, puzzle, caught, puzzle.lamp ? 0 : NEED, time);
  }

  for (const p of machine.parts) if (p.kind === 'eye') drawSight(ctx, p);
  for (const w of machine.wires) {
    const a = partById(w.from), b = partById(w.to);
    if (a && b) drawWire(ctx, outputPort(a), inputPort(b, w.slot), a.out, time);
  }
  if (drag && drag.type === 'wire') {
    const a = drag.from ? outputPort(partById(drag.from)) : drag.at;
    const b = drag.from ? drag.at : inputPort(partById(drag.to), drag.slot);
    drawWire(ctx, a, b, drag.from ? partById(drag.from).out : false, time);
  }
  for (const p of machine.parts) drawPart(ctx, p, inputsOf(p, machine), time, { lift: drag && drag.part === p });

  if (hasBelt()) {
    for (const t of toys) if (t.state !== 'held') drawToy(ctx, t, t.x, t.y);
    const g = grabber();
    if (g) {
      const a = armPos();
      if (arm && arm.toy.state === 'held') drawToy(ctx, arm.toy, a.x, a.y + 4);
      drawArm(ctx, g, a.x, a.y, a.closed);
    }
  }

  drawTop(ctx, mode, done);
  if (finished) drawFinish();
  for (const s of sparks) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - s.age / s.life);
    starPath(ctx, s.x, s.y, s.r);
    ctx.fillStyle = s.c; ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function fillPanel(x, y, w, h) {
  rrect(ctx, x, y, w, h, 18);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fill();
}

function drawFinish() {
  const a = Math.min(1, celebrate * 3);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = '800 110px ui-rounded, "SF Pro Rounded", system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 16; ctx.lineJoin = 'round';
  ctx.strokeStyle = '#ffffff'; ctx.fillStyle = '#3a3f63';
  ctx.strokeText('Yay!', W / 2, H / 2 - 90);
  ctx.fillText('Yay!', W / 2, H / 2 - 90);
  // a big "next" arrow button
  const s = 1 + Math.sin(time * 4) * 0.05;
  ctx.translate(NEXT.x, NEXT.y); ctx.scale(s, s);
  ctx.beginPath(); ctx.arc(0, 0, NEXT.r, 0, Math.PI * 2);
  ctx.fillStyle = '#57b65d'; ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = '#ffffff'; ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.moveTo(-22, -34); ctx.lineTo(34, 0); ctx.lineTo(-22, 34); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// ---- main loop ----------------------------------------------------------------------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}
load(done.indexOf(false) === -1 ? 'bench' : done.indexOf(false));
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { last = performance.now(); });

// For checking from the browser's console while developing.
window.wires = { get mode() { return mode; }, get machine() { return machine; }, get caught() { return caught; }, get finished() { return finished; }, get toys() { return toys; }, get basket() { return basket; }, load,
  // run the game forward by `secs` without waiting for the screen
  advance(secs) { for (let i = 0; i < secs * 60; i++) update(1 / 60); draw(); },
};

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
