// Small made-up sounds with Web Audio. Safari allows sound only after a
// touch, so `wake` is called from the first pointerdown.
let ac = null;

export function wake() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
  }
  if (ac.state === 'suspended') ac.resume();
}

function tone(freq, at, len, type = 'sine', vol = 0.12, slideTo = 0) {
  if (!ac) return;
  const t = ac.currentTime + at;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + len + 0.05);
}

export const snap = () => { tone(900, 0, 0.06, 'square', 0.05); tone(1400, 0.04, 0.08, 'square', 0.04); };
export const snip = () => tone(700, 0, 0.12, 'triangle', 0.08, 300);
export const click = () => tone(500, 0, 0.05, 'square', 0.06);
export const ding = () => { tone(880, 0, 0.3, 'triangle', 0.14); tone(1320, 0.08, 0.35, 'triangle', 0.1); };
export const boing = () => tone(260, 0, 0.35, 'sine', 0.12, 520);
export const bell = () => { tone(1568, 0, 0.5, 'sine', 0.08); tone(2350, 0, 0.3, 'sine', 0.04); };
export const yay = () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.35, 'triangle', 0.14));
export const pop = () => { tone(1200, 0, 0.05, 'square', 0.06, 300); tone(200, 0, 0.12, 'triangle', 0.08); };
// the toys in the party room play a scale, low to high
const NOTES = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
export const note = (i) => tone(NOTES[i % NOTES.length], 0, 0.45, 'triangle', 0.13);
export const fanfare = () => [523, 659, 784, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.14 + (i > 3 ? 0.1 : 0), i === 5 ? 0.8 : 0.22, 'triangle', 0.14));
