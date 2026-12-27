// Short sounds made in the browser. Nothing plays until the visitor clicks something.
let ctx: AudioContext | null = null;
function start() {
  ctx ??= new AudioContext();
  void ctx.resume();
  return ctx;
}
function tone(type: OscillatorType, from: number, to: number, at: number, length: number, loud: number, through?: AudioNode) {
  const c = start(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(loud, t + Math.min(0.02, length * 0.25));
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(through ?? c.destination);
  o.start(t);
  o.stop(t + length + 0.02);
}
function band(freq: number, q: number) {
  const c = start(), f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  f.connect(c.destination);
  return f;
}

/** A chipping sparrow's song is one dry chip repeated quickly. */
export const chirp = () => { for (let i = 0; i < 16; i++) tone('sine', 6900, 3900, i * 0.075, 0.05, 0.07); };
export const talking = () => {
  [130, 150, 120, 165, 140, 118].forEach((f, i) => tone('sawtooth', f, f * 0.86, i * 0.2, 0.16, 0.5, band([700, 500, 900, 600, 450, 800][i], 5)));
};
export const traffic = () => {
  const c = start(), n = c.createBufferSource(), b = c.createBuffer(1, c.sampleRate * 1.8, c.sampleRate), d = b.getChannelData(0);
  let last = 0;
  for (let i = 0; i < d.length; i++) { last = last * 0.985 + (Math.random() * 2 - 1) * 0.05; d[i] = last * Math.sin((Math.PI * i) / d.length); }
  const g = c.createGain();
  g.gain.value = 0.9;
  n.buffer = b;
  n.connect(g).connect(c.destination);
  n.start();
};
export const honk = () => {
  tone('sawtooth', 330, 420, 0, 0.12, 0.35, band(1100, 2));
  tone('sawtooth', 480, 330, 0.12, 0.26, 0.4, band(1300, 2));
};
export const bell = () => { [880, 2210, 3530].forEach((f, i) => tone('sine', f, f * 0.995, 0, 1.4 - i * 0.4, 0.12 / (i + 1))); };
/** A racket meeting a ball. */
export const pock = () => tone('triangle', 420, 170, 0, 0.07, 0.3);
export const tick = () => tone('sine', 900, 1300, 0, 0.07, 0.08);
