// Wires: build machines from loose parts to sort toys.
import { KINDS, inputPort, outputPort, tick, connect, inputsOf, makeMachine, ALL_TOYS } from './circuit.js';
import { PUZZLES, GRABBER, ALL_PARTS, MAKER_SHELF, EYE_CYCLE, sameItem, shelfSlots, shelfSee, LOCKABLE, toolKey } from './puzzles.js';
import {
  W, H, BELT_Y, SPOT_X, BASKET, SHELF, drawWorkshop, drawBasket, drawWire, wirePoints, bezier, drawPart,
  drawSight, drawArm, drawGoalCard, drawTop, topButtons, drawToy, starPath, drawShelf, shelfCells, drawHand,
  MAKER, makerCells, drawMaker, drawSpotlight, drawDemo, DEMO, DEMO_DONE, demoLayout, signCell, SIGN, CARD, drawRipple,
  lockedCells, visibleLocked, drawLocked, drawUnlock,
} from './draw.js';
import { findSpot, clear, ROOMY } from './place.js';
import * as sound from './sound.js';
import { makeBuddy, updateBuddy, drawBuddy, hop, cheer } from './buddy.js';
import { makeParty, stepParty, drawParty, tapParty, KINDS as PARTIES } from './party.js';
import { makeRoom, updateRoom, tapRoom, drawRoom } from './partyroom.js';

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

// ---- saved things ---------------------------------------------------------
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } },
};
// (keys start "wires2-": what the first version saved is left behind)
// finished puzzles and finished guides, saved by puzzle id
const doneIds = store.get('wires2-done-ids', []);
const done = PUZZLES.map((p) => doneIds.includes(p.id));
let custom = store.get('wires2-custom', []); // puzzles made in the maker: lists of toy numbers
const MAX_CUSTOM = 4;

// ---- what's on screen ------------------------------------------------------
// mode: a puzzle number, 'c0'… for a made puzzle, 'bench' or 'maker'
let mode = 0;
let puzzle = null;
let machine = makeMachine([]);
let shelf = [];          // loose parts still on the shelf (the workbench has endless parts)
const builds = new Map(); // what's been built in each puzzle, kept while the page is open
let toys = [], basket = [], arm = null;
let proof = [], kept = 0;  // per toy: has the machine done the right thing with it?
let memo = 'wait', switchAt = -9; // puzzle 10: how far along, and when a switch was last tapped
let progress = 0, finished = false, caught = 0, lampRun = 0, blinks = 0, lampWas = false;
let makerChosen = [];
let time = 0, beltShift = 0, spawnIn = 0, bellIn = 0, celebrate = 0, idle = 0;
let nextId = 1;
const sparks = [];
const taught = store.get('wires2-taught-ids', []);  // puzzles whose guide has been done
const shown = store.get('wires2-shown', []);    // kinds of part whose show has been seen
// tools that have come out of the locked cupboard
const met = store.get('wires2-met', null) || [...new Set(PUZZLES.filter((p, i) => i === 0 || done[i]).flatMap((p) => p.shelf.map(toolKey)))];
let unlock = null;     // { age, items: [{ item, from }], teach }: tools coming out now
let wiggle = null;     // { item, age }: a locked tool that was tapped
let guiding = false;   // this puzzle's guide is running
let demo = null;       // { kind, age }: the little show of a new part
let party = null, party2 = null; // the celebration on screen
let partyCount = store.get('wires2-party', 0);
let topPress = null;   // while guiding, top buttons need a long press
let benchHold = null;  // holding the workbench button: a grown-up starting over
const buddy = makeBuddy();
let buddyTouch = 0;
let tuned = store.get('wires2-tuned', false); // has a matcher ever been changed by tapping?

const isBench = () => mode === 'bench';
const isMaker = () => mode === 'maker';
const isRoom = () => mode === 'party';
const allDone = () => done.every(Boolean);
let room = null, finale = false;
const hasBelt = () => isBench() || !!(puzzle && puzzle.belt);
const hasGrabber = () => isBench() || !!(puzzle && puzzle.grabber);
const toyIndex = (t) => ALL_TOYS.findIndex((a) => a.color === t.color && a.shape === t.shape);

function puzzleFor(key) {
  if (typeof key === 'number') return PUZZLES[key];
  const chosen = custom[+key.slice(1)] || [];
  return { goal: (t) => chosen.includes(toyIndex(t)), belt: true, grabber: true, shelf: MAKER_SHELF };
}

function load(key) {
  if (!isMaker() && !isBench() && puzzle) builds.set(mode, { machine, shelf });
  saveBench();
  mode = key;
  toys = []; basket = []; arm = null; sparks.length = 0;
  proof = ALL_TOYS.map(() => false); kept = 0; memo = 'wait';
  progress = 0; finished = false; caught = 0; lampRun = 0; blinks = 0; lampWas = false;
  spawnIn = 0.3; celebrate = 0; idle = 0; makerChosen = [];
  party = null; party2 = null; demo = null; guiding = false;
  finale = false; unlock = null; wiggle = null;
  if (isMaker()) { puzzle = null; machine = makeMachine([]); shelf = []; return; }
  if (isRoom()) {
    puzzle = null; machine = makeMachine([]); shelf = []; room = makeRoom();
    sound.fanfare(); cheer(buddy, 3);
    return;
  }
  if (isBench()) {
    puzzle = null;
    const saved = store.get('wires2-bench', null);
    machine = makeMachine(saved ? saved.parts : [GRABBER], saved ? saved.wires : []);
    machine.parts.forEach((p) => { if (p.id === 'grab') Object.assign(p, GRABBER); });
    shelf = ALL_PARTS;
    // anything saved in a pile is spread out
    machine.parts.forEach((p, i) => { if (!p.fixed) Object.assign(p, findSpot(p, [grabber(), ...machine.parts.slice(0, i)].filter(Boolean), { left: shelfRight() })); });
  } else {
    puzzle = puzzleFor(key);
    const b = builds.get(key);
    if (b) ({ machine, shelf } = b);
    else { machine = makeMachine(puzzle.grabber ? [GRABBER] : []); shelf = [...puzzle.shelf]; }
    const teach = puzzle.teach && !shown.includes(puzzle.teach) ? puzzle.teach : null;
    if (typeof key === 'number') unlockTools(teach);
    if (teach && !unlock) demo = newDemo(teach);
    guiding = !!(puzzle.guide && typeof key === 'number' && !taught.includes(puzzle.id) && !b);
  }
  nextId = 1 + Math.max(0, ...machine.parts.map((p) => +String(p.id).replace(/\D/g, '') || 0));
}

// Tools this puzzle brings for the first time come out of the cupboard,
// and only then does the try-it card open.
const UNLOCK = 1.7;
function unlockTools(teach) {
  const items = [];
  for (const item of puzzle.shelf) {
    const k = toolKey(item);
    if (met.includes(k)) continue;
    met.push(k);
    const from = lockedCells().find((c) => toolKey(c.item) === k);
    if (from) items.push({ item, from });
  }
  store.set('wires2-met', met);
  if (items.length) unlock = { age: 0, items, teach };
}
function stepUnlock(dt) {
  if (wiggle && (wiggle.age += dt) > 0.5) wiggle = null;
  if (!unlock) return;
  const was = unlock.age;
  unlock.age += dt;
  if (was < 0.4 && unlock.age >= 0.4) {
    sound.ding();
    for (const u of unlock.items) burst(u.from.x, u.from.y, 8, ['#ffc93c', '#ffffff', '#ff9f1c']);
  }
  if (unlock.age < UNLOCK) return;
  const { teach } = unlock;
  unlock = null; idle = 0; sound.snap(); hop(buddy);
  if (teach) demo = newDemo(teach);
}
const usedSlots = () => shelfSlots(puzzle.shelf).length;
const lockedShown = () => (typeof mode === 'number' ? visibleLocked(LOCKABLE.filter((i) => !met.includes(toolKey(i))), usedSlots()) : []);

function saveBench() {
  if (!isBench()) return;
  store.set('wires2-bench', {
    parts: machine.parts.map(({ id, kind, x, y, see, pressed, item, glide }) => ({ id, kind, x, y, ...glide, see, pressed, item })),
    wires: machine.wires,
  });
}

const grabber = () => machine.parts.find((p) => p.id === 'grab');
const partById = (id) => machine.parts.find((p) => p.id === id);
const toyAtSpot = () => toys.find((t) => t.state === 'look') || null;

// ---- parts let go on top of each other ---------------------------------------
// A part let go on another one (or half on the shelf) glides to a clear
// spot, so nothing is ever buried. While teaching, all the parts glide to
// the spots the finger showed, so the next step is easy to see.
function settlePart(part) {
  const others = machine.parts.map((p) => (p.glide ? { ...p, ...p.glide } : p)).filter((p) => p.id !== part.id);
  const avoid = puzzle ? (typeof puzzle.goal === 'function' ? SIGN : CARD) : null;
  let to = findSpot(part, others, { left: shelfRight(), avoid });
  if (guiding && !clear(part, others, ROOMY)) {
    for (const st of puzzle.guide) {
      const p = st.do === 'take' && machine.parts.find((q) => q.kind === st.kind);
      if (p) p.glide = { ...st.to };
    }
    to = part.glide || to;
  }
  if (dist(to, part) < 1) return;
  part.glide = to;
  buddy.target = { x: to.x, y: to.y - KINDS[part.kind].h / 2 - 30 }; buddy.away = 0; buddyTouch = 0.8;
  if (dist(to, part) > 30) sound.boing();
}
function glideParts(dt) {
  for (const p of machine.parts) {
    if (!p.glide || (drag && drag.part === p)) continue;
    const e = 1 - Math.exp(-7 * dt);
    p.x += (p.glide.x - p.x) * e; p.y += (p.glide.y - p.y) * e;
    if (dist(p, p.glide) < 0.5) { p.x = p.glide.x; p.y = p.glide.y; delete p.glide; }
  }
}

// ---- toys on the belt -----------------------------------------------------
const SPEED = 260;
const LOOK = 1.1; // seconds each toy waits in front of the matchers
// Toys stop in front of the matchers only when something could act on them.
const worthStopping = () => machine.parts.some((p) => p.kind === 'eye') || machine.wires.some((w) => w.to === 'grab');
function newToy() {
  let pool = ALL_TOYS;
  const g = puzzle && puzzle.goal;
  if (typeof g === 'function' && puzzle) {
    // toys not yet proved come first, and not one that's already coming
    const coming = (t) => toys.some((x) => x.state !== 'held' && x.x < SPOT_X && x.color === t.color && x.shape === t.shape);
    const left = ALL_TOYS.filter((t, i) => !proof[i]);
    pool = left.filter((t) => !coming(t));
    if (!pool.length) pool = left.length ? left : ALL_TOYS;
  } else if (g === 'remember') {
    // a red one now and then; once the lamp is on, other toys, to see it stays on
    const lit = machine.parts.some((p) => p.kind === 'lamp' && p.out);
    pool = ALL_TOYS.filter((t) => (t.color === 'red') === (!lit && Math.random() < 0.45));
  }
  const t = pool[Math.floor(Math.random() * pool.length)];
  return { ...t, x: -40, y: BELT_Y - 32, state: 'belt', looked: false, wait: 0 };
}

function moveToys(dt) {
  beltShift += SPEED * dt;
  spawnIn -= dt;
  const first = toys.filter((t) => t.state === 'belt' || t.state === 'look').reduce((m, t) => Math.min(m, t.x), Infinity);
  if (spawnIn <= 0 && first > 60) { toys.push(newToy()); spawnIn = 1.2; } // they queue up behind the matchers
  const onBelt = toys.filter((t) => t.state === 'belt' || t.state === 'look').sort((a, b) => b.x - a.x);
  let ahead = Infinity;
  for (const t of onBelt) {
    if (t.state === 'look') {
      t.wait -= dt;
      if (t.wait <= 0 && !(arm && arm.toy === t)) { t.state = 'belt'; t.looked = true; judge(t, false); keptOn(t); }
    } else {
      let nx = Math.min(t.x + SPEED * dt, ahead - 80);
      if (!t.looked && t.x <= SPOT_X && nx >= SPOT_X) {
        if (worthStopping()) { nx = SPOT_X; t.state = 'look'; t.wait = LOOK; } else t.looked = true;
      }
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
const lerp = (a, b, p) => ({ x: a.x + (b.x - a.x) * p, y: a.y + (b.y - a.y) * p });

function moveArm(dt) {
  const g = grabber();
  if (!g) return;
  const spot = toyAtSpot();
  // give the matchers and gates a moment to see the toy before the claw moves
  const looked = spot && spot.wait < LOOK - 0.4;
  if (!arm && g.out && looked) arm = { phase: 'down', p: 0, toy: spot };
  if (!arm) return;
  arm.p += dt / { down: 0.25, carry: 0.55, back: 0.35 }[arm.phase];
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
  if (arm.phase === 'carry') { const q = lerp(DOWN, DROP, e); q.y -= Math.sin(e * Math.PI) * 60; return { ...q, closed: true }; }
  return { ...lerp(DROP, REST, e), closed: false };
}

function drop(toy) {
  toys = toys.filter((t) => t !== toy);
  judge(toy, true);
  if (puzzle && typeof puzzle.goal === 'function' && !puzzle.goal(toy)) {
    // not one of these: it hops back out onto the belt, no harm done
    sound.boing();
    toys.push({ ...toy, state: 'hop', hop: 0, x: BASKET.x, y: BASKET.y - 30 });
    return;
  }
  basket.push(toy);
  sound.ding();
  hop(buddy);
  burst(BASKET.x, BASKET.y - 40, 12, ['#ffc93c', '#ffffff']);
}

// A catching puzzle is done once the machine has done the right thing with
// every one of the nine toys: caught each one the sign wants, and let each
// other one go by. Each is ticked on the sign; doing the wrong thing with
// a toy takes just its tick away again.
// Remembering: the lamp is a "a red one came" light. Three stars: a red
// toy turns it on; it stays on while two other toys go by; then the switch
// turns it off. The lamp coming on with no red toy there, or going out by
// itself, starts it again (a lamp wired straight to the red matcher goes
// out as soon as the red toy has gone).
function keptOn(toy) {
  if (!puzzle || puzzle.goal !== 'remember' || finished || toy.color === 'red' || memo !== 'lit') return;
  const lit = machine.parts.some((p) => p.kind === 'lamp' && p.out);
  if (!lit) return;
  kept++; sound.click();
  if (kept >= 2) { memo = 'held'; progress = 2 / 3; starAt(1); }
}
function rememberLamp(on) {
  if (on && !lampWas) {
    const spot = toyAtSpot();
    if (memo === 'wait' && spot && spot.color === 'red') { memo = 'lit'; kept = 0; progress = 1 / 3; starAt(0); }
    else { memo = 'wait'; progress = 0; }
  } else if (!on && lampWas) {
    if (memo === 'held' && time - switchAt < 0.6) win();
    else { memo = 'wait'; progress = 0; }
  }
}
// a burst on the goal card's star that just filled
function starAt(i) {
  burst(CARD.x + CARD.w / 2 + (i - 1) * 34, CARD.y + CARD.h + 22, 10, ['#ffc93c', '#ffffff']);
  sound.ding();
}

function judge(toy, caughtIt) {
  if (!puzzle || typeof puzzle.goal !== 'function' || finished) return;
  if (!caughtIt && !machine.wires.some((w) => w.to === 'grab')) return; // nothing was trying
  const i = toyIndex(toy);
  const right = puzzle.goal(toy) === caughtIt;
  if (right && !proof[i]) {
    const c = signCell(i);
    burst(c.x, c.y, 10, ['#57b65d', '#ffffff', '#ffc93c']);
    if (!caughtIt) sound.click();
  }
  proof[i] = right;
  const n = proof.filter(Boolean).length;
  progress = n / proof.length;
  if (n === proof.length) win();
}

function win() {
  finished = true;
  progress = 1;
  celebrate = 0;
  if (guiding) { guiding = false; taught.push(puzzle.id); store.set('wires2-taught-ids', taught); }
  const wasAll = allDone();
  if (typeof mode === 'number') {
    done[mode] = true;
    if (!doneIds.includes(puzzle.id)) { doneIds.push(puzzle.id); store.set('wires2-done-ids', doneIds); }
  }
  // the last puzzle done: everything at once, and the party room opens
  finale = !wasAll && allDone();
  if (finale) {
    party = makeParty('bubbles', W, H); party2 = makeParty('confetti', W, H);
    sound.fanfare(); cheer(buddy, 6);
  } else {
    party = makeParty(PARTIES[partyCount % PARTIES.length], W, H);
    partyCount++; store.set('wires2-party', partyCount);
    sound.yay(); cheer(buddy, 3);
  }
}

function burst(x, y, n, colors) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, sp = 100 + Math.random() * 380;
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 200, age: 0, life: 1 + Math.random(), r: 7 + Math.random() * 9, c: colors[i % colors.length] });
  }
}

// ---- update ------------------------------------------------------------------
let tickIn = 0;
function update(dt) {
  time += dt; celebrate += dt; idle += dt;
  tickIn -= dt;
  if (tickIn <= 0) { tick(machine, toyAtSpot()); tickIn = 0.06; }
  glideParts(dt);
  stepUnlock(dt);
  // while a step is being shown, nothing else moves to draw the eye
  if (hasBelt() && !(guiding && (demo || unlock || currentStep()))) moveToys(dt);
  if (hasGrabber()) moveArm(dt);
  checkLampGoals(dt);
  if (demo) {
    demo.age += dt;
    // the tick to close comes once something has been tried (or after a
    // while, or straight away for a clock, which has nothing to press)
    if (demo.tried || demo.age > 8 || (demo.kind === 'clock' && demo.age > 2)) demo.ready = true;
  }
  if (party) stepParty(party, dt);
  if (party2) stepParty(party2, dt);
  if (isRoom()) {
    updateRoom(room, dt, W, H);
    // the buddy dances by the trophy, now and then hopping
    buddy.target = { x: 640 + Math.sin(time * 0.8) * 30, y: 430 }; buddy.away = 0;
    if (buddy.hop === 0 && Math.random() < dt * 0.8) hop(buddy);
  }
  if (benchHold && time - benchHold.at > HOLD) startOver();
  if (topPress && time - topPress.at > 0.8) { const k = topPress.key; topPress = null; load(k); sound.click(); }
  updateGuide();
  moveBuddy(dt);
  const ringing = machine.parts.some((p) => p.kind === 'bell' && p.out);
  bellIn -= dt;
  if (ringing && bellIn <= 0) { sound.bell(); bellIn = 0.45; }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.age += dt; s.vy += 500 * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    if (s.age > s.life) sparks.splice(i, 1);
  }
}

function checkLampGoals(dt) {
  if (!puzzle || finished || typeof puzzle.goal === 'function') return;
  const lamp = machine.parts.find((p) => p.kind === 'lamp');
  const on = !!(lamp && lamp.out);
  lampRun = on ? lampRun + dt : 0;
  if (puzzle.goal === 'lamp') { progress = on ? Math.min(1, lampRun / 0.6) : 0; if (lampRun > 0.6) win(); }
  if (puzzle.goal === 'blink') {
    if (on && !lampWas) blinks++;
    progress = Math.min(1, blinks / 3);
    if (blinks >= 3) win();
  }
  if (puzzle.goal === 'remember') rememberLamp(on);

  lampWas = on;
}

// ---- the guide: the first time through the first puzzles -------------------
// The current step is the first one not yet done, so undoing something just
// brings its step back.
const kindOnBoard = (kind) => machine.parts.find((p) => p.kind === kind && !(drag && drag.part === p));
function stepDone(st) {
  if (st.do === 'take') return !!kindOnBoard(st.kind);
  if (st.do === 'wire') {
    return machine.wires.some((w) => partById(w.from)?.kind === st.from && partById(w.to)?.kind === st.to);
  }
  if (st.do === 'tap') return !!machine.parts.find((p) => p.kind === 'switch' && p.pressed);
  return true;
}
let guideAt = -1;
function currentStep() {
  if (!guiding || demo || unlock || finished) return null;
  return puzzle.guide.find((st) => !stepDone(st)) || null;
}
function updateGuide() {
  const st = currentStep();
  const at = st ? puzzle.guide.indexOf(st) : -1;
  if (at !== guideAt) {
    if (at > guideAt && guideAt >= 0) { hop(buddy, true); sound.ding(); idle = 0; }
    guideAt = at;
    if (at >= 0) idle = 0;
  }
}
// Where the showing finger goes for a step: from a to b.
function stepPoints(st) {
  if (st.do === 'take') {
    const c = shelfCells(shelfSlots(shelf)).find((c) => c.item.kind === st.kind && c.count);
    return c ? { a: c, b: st.to } : null;
  }
  if (st.do === 'wire') {
    const a = kindOnBoard(st.from), b = kindOnBoard(st.to);
    return a && b ? { a: outputPort(a), b: inputPort(b, 0) } : null;
  }
  const sw = kindOnBoard('switch');
  return sw ? { a: sw, b: sw } : null;
}
// Is this touch allowed while a step is showing?
function stepAllows(st, p) {
  const pts = stepPoints(st);
  if (!pts) return true;
  return dist(p, pts.a) < { take: 70, wire: 60, tap: 80 }[st.do];
}

// ---- trying out a new part ---------------------------------------------------------
function newDemo(kind) { return { kind, age: 0, sw: [false, false], toy: 0, mem: false, tried: false, ready: false }; }
function demoTap(p) {
  const q = { x: p.x - (DEMO.x + DEMO.w / 2), y: p.y - (DEMO.y + DEMO.h / 2) };
  if (demo.ready && dist(q, DEMO_DONE) < DEMO_DONE.r + 12) {
    if (!shown.includes(demo.kind)) { shown.push(demo.kind); store.set('wires2-shown', shown); }
    demo = null; hop(buddy); sound.click();
    return;
  }
  const L = demoLayout(demo.kind, demo, time);
  if (L.toy && dist(q, L.toyAt) < 60) { demo.toy++; demo.tried = true; sound.click(); return; }
  for (const part of L.parts) {
    if (part.tap != null && dist(q, part) < 55) {
      demo.sw[part.tap] = !demo.sw[part.tap]; demo.tried = true; sound.click();
      return;
    }
  }
}

// ---- showing a tap: the buddy jumps on the button, again and again ----------
let jumpIn = 0, jumping = false, landed = Infinity; // landed: seconds since it last came down on the button
function showTap(dt, sw) {
  landed += dt;
  if (!sw) { jumping = false; landed = Infinity; jumpIn = 0.2; return; }
  if (jumping && buddy.hop === 0) { jumping = false; landed = 0; jumpIn = 0.5; }
  if (jumping || buddy.hop > 0 || dist(buddy, buddy.target) > 6) return;
  jumpIn -= dt;
  if (jumpIn <= 0) { hop(buddy, true, 60); jumping = true; }
}

// ---- the buddy ----------------------------------------------------------------
function moveBuddy(dt) {
  const spot = toyAtSpot();
  let follow = drag ? 'finger' : null, tapping = null;
  if (drag && drag.type === 'part') {
    buddy.target = { x: drag.part.x, y: drag.part.y - KINDS[drag.part.kind].h / 2 - 30 };
    buddy.carry = true;
  } else if (drag && drag.type === 'wire') {
    buddy.target = { x: drag.at.x, y: drag.at.y - 46 };
    buddy.carry = true;
  } else {
    buddy.carry = false;
    const st = currentStep(), pts = st && stepPoints(st);
    if (pts && idle > 0.6) {
      // showing how: ride along with the pointing finger, and when it
      // starts over, glide back rather than jump
      const h = handAt(pts.a, pts.b, idle - 0.6);
      buddy.target = { x: h.x, y: h.y - (st.do === 'take' ? 95 : 50) };
      if (st.do === 'tap') { tapping = pts.a; buddy.target.y = pts.a.y - 56; } // standing on the button
      buddy.away = 0; follow = 'chase';
    }
  }
  buddy.look = spot || (drag && (drag.at || drag.part)) || null;
  // just after a tap it hurries over, then it can wander home in a while
  buddyTouch = Math.max(0, buddyTouch - dt);
  updateBuddy(buddy, dt, follow || (buddyTouch > 0 ? 'chase' : null));
  showTap(dt, tapping);
}
function handAt(a, b, t) {
  const p = Math.min(1, (t % 2.4) / 1.6), e = p * p * (3 - 2 * p);
  return { x: a.x + (b.x - a.x) * e, y: a.y + (b.y - a.y) * e };
}

// ---- the show-me hand, for the first puzzles --------------------------------
function hint() {
  if (guiding || demo || unlock || drag) return null;
  if (isMaker()) {
    // tap some toys, then the tick
    if (!makerChosen.length && idle > 2) { const c = makerCells()[0]; return { a: c, b: c }; }
    if (makerChosen.length && idle > 3) return { a: MAKER.done, b: MAKER.done };
    return null;
  }
  // the first time a matcher that can be changed is out, show tapping it
  const tun = !tuned && machine.parts.find((p) => p.kind === 'eye' && p.item && p.item.tunable);
  if (tun && idle > 2) return { a: tun, b: tun };
  if (typeof mode !== 'number' || !['lamp', 'blink', 'all', 'red', 'onestar'].includes(puzzle.id) || finished || idle < 4) return null;
  const cells = shelfCells(shelfSlots(shelf)).filter((c) => c.count);
  if (cells.length) return { a: cells[0], b: { x: 380, y: 360 } };
  const sol = puzzle.solution;
  const find = (id) => {
    if (id === 'grab') return grabber();
    const sp = sol.parts.find((p) => p.id === id);
    return machine.parts.find((p) => p.item && sameItem(p.item, { kind: sp.kind, see: sp.see }));
  };
  for (const w of sol.wires) {
    const a = find(w.from), b = find(w.to);
    if (a && b && !machine.wires.some((x) => x.from === a.id && x.to === b.id)) {
      return { a: outputPort(a), b: inputPort(b, w.slot || 0) };
    }
  }
  const sw = machine.parts.find((p) => p.kind === 'switch' && !p.pressed);
  if (sw) return { a: sw, b: sw };
  return null;
}

// ---- touch ------------------------------------------------------------------------
const NEXT = { x: W / 2, y: H / 2 + 40, r: 70 };
let drag = null;

const toBoard = (e) => ({ x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale });
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const shelfRight = () => SHELF.x + (shelfSlots(shelf).length > 6 ? SHELF.w : 140);

function hitPart(p) {
  for (let i = machine.parts.length - 1; i >= 0; i--) {
    const q = machine.parts[i], k = KINDS[q.kind];
    if (Math.abs(p.x - q.x) < k.w / 2 + 6 && Math.abs(p.y - q.y) < k.h / 2 + 6) return q;
  }
  return null;
}

// Where a wire let go at p should join: the nearest socket (or plug), or
// else, anywhere on a part counts: its nearest empty socket, or its plug.
function wireTarget(p, want) {
  const near = nearestPort(p, want, 60);
  if (near) return near;
  const part = hitPart(p);
  if (!part) return null;
  if (want === 'out') return KINDS[part.kind].output ? { part, slot: 0 } : null;
  const full = (s) => machine.wires.some((w) => w.to === part.id && w.slot === s);
  const slots = Array.from({ length: KINDS[part.kind].inputs }, (_, s) => s)
    .sort((a, b) => full(a) - full(b) || dist(p, inputPort(part, a)) - dist(p, inputPort(part, b)));
  return slots.length ? { part, slot: slots[0] } : null;
}

function nearestPort(p, want, max = 44) {
  let best = null, bd = max;
  for (const q of machine.parts) {
    const k = KINDS[q.kind];
    if (want !== 'in' && k.output) { const d = dist(p, outputPort(q)); if (d < bd) { bd = d; best = { part: q, kind: 'out' }; } }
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

function nextKey() {
  if (finale) return 'party';                       // all done just now
  if (typeof mode !== 'number') return 'maker';     // a made-up puzzle: make another
  if (!allDone()) {
    // the next puzzle not yet done (going round to the start if need be)
    const after = done.findIndex((d, i) => !d && i > mode);
    return after >= 0 ? after : done.indexOf(false);
  }
  return mode + 1 < PUZZLES.length ? mode + 1 : 'party';
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.wake();
  const before = { idle, target: buddy.target };
  idle = 0;
  // One finger at a time. A drag whose finger-up never arrived (it can get
  // lost to a system gesture) is dropped here so the board never gets stuck.
  if (drag) {
    const d = drag;
    drag = null;
    if (d.type === 'part' && d.moved) settlePart(d.part);
    saveBench();
  }
  const p = toBoard(e);
  if (!demo) { buddy.target = { x: p.x, y: p.y - 60 }; buddy.away = 0; buddyTouch = 0.5; }

  for (const b of topButtons(PUZZLES.length, custom.length)) {
    if (dist(p, b) < b.r + 8) {
      if (b.key === 'bench') benchHold = { at: time };
      if (b.key === mode) return;
      if (b.key === 'party' && !allDone()) { sound.boing(); hop(buddy); return; } // still wrapped
      if (guiding) topPress = { key: b.key, at: time }; // a long press, so the lesson isn't lost by accident
      else { load(b.key); sound.click(); }
      return;
    }
  }
  if (demo) { demoTap(p); return; }
  if (unlock) return; // a moment, while the new tool comes out
  if (isMaker()) { makerTap(p); return; }
  if (isRoom()) {
    const hit = tapRoom(room, p);
    if (hit === 'bubble') sound.pop();
    else if (typeof hit === 'number') sound.note(hit);
    else if (hit === 'trophy') { sound.yay(); cheer(buddy, 2); }
    return;
  }
  if (finished && party && party.age > 1 && dist(p, NEXT) < NEXT.r + 10) { load(nextKey()); sound.click(); return; }
  if (finished && party && tapParty(party, p)) { sound.pop(); return; }
  if (finished && party && party.age < 1) return;
  // tap the buddy to see the show of this puzzle's new part again (not
  // while it's showing a step: it sits right by what to touch)
  if (!drag && dist(p, buddy) < 36 && puzzle && puzzle.teach && !currentStep()) { demo = newDemo(puzzle.teach); return; }
  const st = currentStep();
  if (st && !stepAllows(st, p)) {
    // not that: the buddy keeps showing, rather than going to look
    idle = before.idle; buddy.target = before.target;
    hop(buddy);
    return;
  }
  if (st && st.do === 'tap') {
    // anywhere on the switch counts, however wobbly the tap
    kindOnBoard('switch').pressed = true; sound.click(); hop(buddy);
    return;
  }

  if (p.x < shelfRight() && p.y > SHELF.y && p.y < SHELF.y + SHELF.h) {
    const locked = lockedShown().find((c) => Math.abs(c.x - p.x) < 32 && Math.abs(c.y - p.y) < 27);
    if (locked) { wiggle = { item: locked.item, age: 0 }; sound.click(); hop(buddy); return; } // not yet
    const cells = shelfCells(shelfSlots(shelf));
    const c = cells.reduce((m, x) => (!m || dist(x, p) < dist(m, p) ? x : m), null);
    if (c && dist(c, p) < 80 && c.count) {
      const item = c.item;
      if (st && st.do === 'take' && item.kind !== st.kind) return;
      if (!isBench()) shelf.splice(shelf.findIndex((x) => sameItem(x, item)), 1);
      const part = { id: `b${nextId++}`, kind: item.kind, x: p.x, y: p.y, out: false, pressed: false, see: item.see && { ...shelfSee(item, time) }, item };
      machine.parts.push(part);
      drag = { type: 'part', part, dx: 0, dy: 0, moved: true, id: e.pointerId };
      canvas.setPointerCapture?.(e.pointerId);
      sound.click();
    }
    return;
  }
  const port = nearestPort(p);
  if (port) {
    if (port.kind === 'out') drag = { type: 'wire', from: port.part.id, at: p, id: e.pointerId };
    else {
      const w = machine.wires.find((w) => w.to === port.part.id && w.slot === port.slot);
      if (w) { machine.wires = machine.wires.filter((x) => x !== w); drag = { type: 'wire', from: w.from, at: p, id: e.pointerId }; }
      else drag = { type: 'wire', to: port.part.id, slot: port.slot, at: p, id: e.pointerId };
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
  if (w) { machine.wires = machine.wires.filter((x) => x !== w); sound.snip(); saveBench(); }
});

function makerTap(p) {
  for (const c of makerCells()) {
    if (dist(p, c) < 60) {
      makerChosen = makerChosen.includes(c.i) ? makerChosen.filter((i) => i !== c.i) : [...makerChosen, c.i];
      sound.click();
      return;
    }
  }
  if (makerChosen.length && dist(p, MAKER.done) < MAKER.done.r + 10) {
    custom = [...custom, makerChosen].slice(-MAX_CUSTOM);
    store.set('wires2-custom', custom);
    for (const k of [...builds.keys()]) if (typeof k === 'string') builds.delete(k);
    sound.yay();
    load(`c${custom.length - 1}`);
  }
}

canvas.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const p = toBoard(e);
  if (drag.type === 'wire') { drag.at = p; return; }
  if (!drag.moved && dist(p, drag.start) < 12) return;
  if (drag.part.fixed) return;
  drag.moved = true;
  delete drag.part.glide;
  const k = KINDS[drag.part.kind];
  drag.part.x = Math.max(k.w / 2, Math.min(W - k.w / 2 - 20, p.x - drag.dx));
  drag.part.y = Math.max(k.h / 2 + 70, Math.min(600 - k.h / 2, p.y - drag.dy));
});

function endDrag(e) {
  topPress = null;
  if (!drag || e.pointerId !== drag.id) return;
  const d = drag;
  drag = null;
  if (d.type === 'wire') {
    const p = toBoard(e);
    let ok = false;
    if (d.from) { const t = wireTarget(p, 'in'); if (t) ok = connect(machine, d.from, t.part.id, t.slot); }
    else { const t = wireTarget(p, 'out'); if (t) ok = connect(machine, t.part.id, d.to, d.slot); }
    const st = currentStep();
    if (ok && st && st.do === 'wire') {
      const w = machine.wires[machine.wires.length - 1];
      if (!stepDone(st)) { machine.wires = machine.wires.filter((x) => x !== w); ok = false; }
    }
    if (ok) sound.snap();
  } else if (!d.moved) {
    if (d.part.kind === 'switch') { d.part.pressed = !d.part.pressed; switchAt = time; sound.click(); hop(buddy); }
    else if (d.part.kind === 'eye' && d.part.item && d.part.item.tunable) {
      const i = EYE_CYCLE.findIndex((s) => JSON.stringify(s) === JSON.stringify(d.part.see || {}));
      d.part.see = { ...EYE_CYCLE[(i + 1) % EYE_CYCLE.length] };
      if (!tuned) { tuned = true; store.set('wires2-tuned', true); }
      sound.click();
    }
  } else if (!d.part.fixed && d.part.x - KINDS[d.part.kind].w / 4 < shelfRight()) {
    // dropped back on the shelf: put it away
    machine.parts = machine.parts.filter((p) => p !== d.part);
    machine.wires = machine.wires.filter((w) => w.from !== d.part.id && w.to !== d.part.id);
    if (!isBench() && d.part.item) shelf.push(d.part.item);
    sound.snip();
  } else if (!d.part.fixed) settlePart(d.part);
  saveBench();
}
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(ev, endDrag);
for (const ev of ['pointerup', 'pointercancel']) canvas.addEventListener(ev, () => { benchHold = null; });

// Starting over, for grown-ups: hold the workbench button for a few
// seconds, then say yes in the box that comes up (it has words, on
// purpose). Stars, lessons and tools met are cleared; puzzles made in the
// maker and the workbench are kept.
const HOLD = 3;
function startOver() {
  benchHold = null;
  if (!window.confirm('Start Wires over from puzzle 1?\n\nAll stars, lessons and unlocked tools are cleared. Puzzles made in the puzzle maker and the workbench are kept.')) return;
  const keep = ['wires2-custom', 'wires2-bench'];
  for (const k of Object.keys(localStorage)) if (k.startsWith('wires2-') && !keep.includes(k)) localStorage.removeItem(k);
  location.reload();
}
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
  const catching = puzzle && typeof puzzle.goal === 'function';
  if (hasGrabber()) drawBasket(ctx, basket, catching ? puzzle.goal : null, proof, toyAtSpot() && toyIndex(toyAtSpot()), time);
  if (isMaker()) {
    drawMaker(ctx, makerChosen, time);
  } else if (isRoom()) {
    drawRoom(ctx, room, time, done.filter(Boolean).length, { drawToy, starPath });
  } else {
    drawShelf(ctx, shelfSlots(shelf), time, isBench(), unlock ? unlock.items.map((u) => u.item) : []);
    drawLocked(ctx, lockedShown(), time, wiggle);
    if (puzzle && !catching) drawGoalCard(ctx, puzzle, progress, currentStep() ? 0 : time);
  }

  const spotToy = toyAtSpot();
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
  for (const p of machine.parts) drawPart(ctx, p, inputsOf(p, machine), time, { lift: drag && drag.part === p, toy: spotToy, dip: p.kind === 'switch' ? Math.max(0, 1 - landed / 0.3) : 0 });

  if (hasBelt()) for (const t of toys) if (t.state !== 'held') drawToy(ctx, t, t.x, t.y);
  const g = grabber();
  if (g) {
    const a = armPos();
    if (arm && arm.toy.state === 'held') drawToy(ctx, arm.toy, a.x, a.y + 4);
    drawArm(ctx, g, a.x, a.y, a.closed);
  }

  if (unlock) {
    const cells = shelfCells(shelfSlots(shelf));
    for (const u of unlock.items) {
      const c = cells.find((c) => c.item === u.item);
      if (c) drawUnlock(ctx, u.from, c, unlock.age, time);
    }
  }
  drawTop(ctx, mode, done, custom.length, time);
  if (benchHold && time - benchHold.at > 0.6) {
    // a ring fills round the workbench button while it's held
    const b = topButtons(PUZZLES.length, custom.length).find((x) => x.key === 'bench');
    const k = Math.min(1, (time - benchHold.at - 0.6) / (HOLD - 0.6));
    ctx.save(); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.strokeStyle = '#3a3f63';
    ctx.beginPath(); ctx.arc(b.x, b.y, b.r + 7, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); ctx.stroke(); ctx.restore();
  }
  const st = currentStep(), pts = st && stepPoints(st);
  if (pts && !drag) {
    // (one hole for a tap: two in the same place would cancel out)
    const holes = st.do === 'tap' ? [{ x: pts.a.x, y: pts.a.y, r: 100 }]
      : [{ ...pts.a, r: st.do === 'take' ? 70 : 64 }, { ...pts.b, r: st.do === 'take' ? 110 : 64 }];
    drawSpotlight(ctx, holes, Math.min(1, idle * 2));
    if (idle > 0.6) {
      const h = handAt(pts.a, pts.b, idle - 0.6);
      if (st.do === 'take') {
        // a see-through copy of the part, carried by the buddy
        ctx.save(); ctx.globalAlpha = 0.5;
        const c = pts.a;
        drawPart(ctx, { ...c.item, x: h.x, y: h.y, out: false }, [false, false], time);
        ctx.restore();
      } else if (st.do === 'wire') {
        ctx.save(); ctx.globalAlpha = 0.6; drawWire(ctx, pts.a, h, false, time); ctx.restore();
      }
      if (st.do !== 'tap') drawHand(ctx, pts.a, pts.b, idle - 0.6);
      else if (landed < 0.6) drawRipple(ctx, pts.a, landed / 0.6);
    }
  }
  const h = hint();
  if (h && !drag) drawHand(ctx, h.a, h.b, idle);
  drawBuddy(ctx, buddy, time, { crown: allDone() });
  if (demo) {
    drawSpotlight(ctx, [], Math.min(1, demo.age * 3));
    ctx.save(); ctx.globalAlpha = Math.min(1, demo.age * 3);
    drawDemo(ctx, demo, demo.age);
    ctx.restore();
  }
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

function drawFinish() {
  if (party) drawParty(ctx, party, W, H);
  if (party2) drawParty(ctx, party2, W, H);
  if (!party || party.age < 1) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, (party.age - 1) * 3);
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
load(done.indexOf(false) === -1 ? 'maker' : done.indexOf(false));
requestAnimationFrame(frame);
document.addEventListener('visibilitychange', () => { last = performance.now(); });

// For checking from the browser's console while developing.
window.wires = {
  get mode() { return mode; }, get machine() { return machine; }, get shelf() { return shelf; },
  get finished() { return finished; }, get toys() { return toys; }, get basket() { return basket; },
  get progress() { return progress; }, get proof() { return proof; }, load,
  // run the game forward by `secs` without waiting for the screen
  advance(secs) { for (let i = 0; i < secs * 60; i++) update(1 / 60); draw(); },
  get memo() { return memo; }, startOver,
  get guiding() { return guiding; }, get demo() { return demo; }, get unlock() { return unlock; }, get step() { return currentStep(); }, buddy,
};

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
