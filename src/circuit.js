// The machine: parts joined by wires, and how power moves through them.
// No drawing here, so it can be tested on its own.
//
// Every part has an output (on or off) and some inputs. Each tick, every
// part looks at what its inputs were a moment ago and sets its output, so
// power takes a short, visible moment to travel through a machine.

export const COLORS = ['red', 'blue', 'yellow'];
export const SHAPES = ['ball', 'block', 'star'];
export const ALL_TOYS = COLORS.flatMap((color) => SHAPES.map((shape) => ({ color, shape })));

// Size and ports of each kind of part, in board units.
export const KINDS = {
  switch:  { w: 110, h: 90, inputs: 0, output: true },
  eye:     { w: 100, h: 100, inputs: 0, output: true },
  and:     { w: 130, h: 104, inputs: 2, output: true },
  or:      { w: 130, h: 104, inputs: 2, output: true },
  not:     { w: 120, h: 84, inputs: 1, output: true },
  yes:     { w: 120, h: 84, inputs: 1, output: true }, // passes its input straight on
  xor:     { w: 130, h: 104, inputs: 2, output: true },
  flipflop:{ w: 130, h: 110, inputs: 2, output: true }, // top input turns it ON, bottom OFF; it remembers
  clock:   { w: 100, h: 100, inputs: 0, output: true }, // on and off by itself
  delay:   { w: 150, h: 70, inputs: 1, output: true },  // passes on its input a moment later
  lamp:    { w: 100, h: 110, inputs: 1, output: false },
  bell:    { w: 100, h: 100, inputs: 1, output: false },
  grabber: { w: 130, h: 90, inputs: 1, output: false },
};

export function inputPort(part, slot) {
  const k = KINDS[part.kind];
  const dy = k.inputs === 2 ? (slot === 0 ? -26 : 26) : 0;
  return { x: part.x - k.w / 2 - 14, y: part.y + dy };
}

export function outputPort(part) {
  const k = KINDS[part.kind];
  return { x: part.x + k.w / 2 + 14, y: part.y };
}

export function sees(see, toy) {
  if (!toy) return false;
  if (see.color) return toy.color === see.color;
  if (see.shape) return toy.shape === see.shape;
  return true; // an eye for "any toy"
}

// What reaches each input of a part.
export function inputsOf(part, machine) {
  const k = KINDS[part.kind];
  const vals = [];
  for (let slot = 0; slot < k.inputs; slot++) {
    const w = machine.wires.find((w) => w.to === part.id && w.slot === slot);
    const src = w && machine.parts.find((p) => p.id === w.from);
    vals.push(!!(src && src.out));
  }
  return vals;
}

// Time parts count in ticks (the game ticks about 16 times a second).
export const CLOCK_TICKS = 16; // on for this many ticks, then off as long
export const DELAY_TICKS = 16; // how long a delay holds a signal

// One tick: every part updates from the values of a moment ago.
// toy is the toy in front of the eyes (or null).
export function tick(machine, toy) {
  machine.ticks = (machine.ticks || 0) + 1;
  const next = machine.parts.map((p) => {
    const ins = inputsOf(p, machine);
    switch (p.kind) {
      case 'switch': return !!p.pressed;
      case 'eye': return sees(p.see, toy);
      case 'and': return ins[0] && ins[1];
      case 'or': return ins[0] || ins[1];
      case 'not': return !ins[0];
      case 'yes': return ins[0];
      case 'xor': return ins[0] !== ins[1];
      case 'flipflop':
        if (ins[1]) p.memory = false;
        else if (ins[0]) p.memory = true;
        return !!p.memory;
      case 'clock':
        // the hand goes once round every two halves: on in the first half
        p.phase = (machine.ticks % (2 * CLOCK_TICKS)) / (2 * CLOCK_TICKS);
        return p.phase < 0.5;
      case 'delay': {
        // a row of little lights carrying the signal along
        p.line = p.line || Array(DELAY_TICKS).fill(false);
        p.line.unshift(ins[0]);
        return p.line.pop();
      }
      default: return ins[0]; // lamp, bell, grabber: "on" when powered
    }
  });
  machine.parts.forEach((p, i) => { p.out = next[i]; });
}

// Settle fully (for tests, and for judging): tick until nothing changes.
export function settle(machine, toy, max = 30) {
  for (let i = 0; i < max; i++) {
    const before = machine.parts.map((p) => p.out).join();
    tick(machine, toy);
    if (machine.parts.map((p) => p.out).join() === before) return true;
  }
  return false; // it keeps flickering (a loop): fine on the workbench
}

// Adds a wire from a part's output to another's input, replacing any
// wire already on that input. Returns false if it makes no sense.
export function connect(machine, from, to, slot) {
  if (from === to) return false;
  const a = machine.parts.find((p) => p.id === from);
  const b = machine.parts.find((p) => p.id === to);
  if (!a || !b || !KINDS[a.kind].output || slot >= KINDS[b.kind].inputs) return false;
  machine.wires = machine.wires.filter((w) => !(w.to === to && w.slot === slot));
  machine.wires.push({ from, to, slot });
  return true;
}

export function makeMachine(parts, wires = []) {
  return {
    parts: parts.map((p, i) => ({ id: p.id || `p${i}`, out: false, pressed: false, ...p })),
    wires: wires.map((w) => ({ slot: 0, ...w })),
  };
}
