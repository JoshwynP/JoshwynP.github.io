// The lettering on this site: every stroke is a bundle of parallel wires that only turns in 45 degree
// steps, the way traces run on a circuit board. Used for the gold name on the board and, as SVG, for titles.
export type Point = [number, number];
type Glyph = { w: number; s: Point[][] };

// Centre lines on a grid 4 units tall, for a bundle 1 unit wide. Later strokes pass over earlier ones.
const p = (text: string) => text.split('|').map((s) => s.trim().split(' ').map((q) => q.split(',').map(Number) as Point));
const glyph = (w: number, text: string): Glyph => ({ w, s: p(text) });
const O = '1.5,0 2.2,0 3,.8 3,3.2 2.2,4 .8,4 0,3.2 0,.8 .8,0 1.5,0';
const G: Record<string, Glyph> = {
  A: glyph(3, '0,2.6 3,2.6|0,4 0,.9 .9,0 2.1,0 3,.9 3,4'),
  B: glyph(3, '2,2 2.2,2 3,2.8 3,3.2 2.2,4 0,4|0,2 2,2 2.7,1.3 2.7,.7 2,0 0,0|0,0 0,4'),
  C: glyph(2.8, '2.8,0 .8,0 0,.8 0,3.2 .8,4 2.8,4'),
  D: glyph(3, '0,0 2,0 3,1 3,3 2,4 0,4|0,0 0,4'),
  E: glyph(2.7, '0,2 2.4,2|2.7,0 .8,0 0,.8 0,3.2 .8,4 2.7,4'),
  F: glyph(2.7, '0,2 2.4,2|2.7,0 .8,0 0,.8 0,4'),
  G: glyph(3, '3,0 .8,0 0,.8 0,3.2 .8,4 2.2,4 3,3.2 3,2.2 1.7,2.2'),
  H: glyph(3, '0,2 3,2|0,0 0,4|3,0 3,4'),
  I: glyph(0, '0,0 0,4'),
  J: glyph(2.8, '2.8,0 2.8,3.2 2,4 .8,4 0,3.2 0,2.7'),
  K: glyph(3, '3,0 3,.4 1.4,2 0,2|1.4,2 3,3.6 3,4|0,0 0,4'),
  L: glyph(2.6, '0,0 0,3.2 .8,4 2.6,4'),
  M: glyph(4.4, '2.2,0 2.2,3.2|0,4 0,.8 .8,0 3.6,0 4.4,.8 4.4,4'),
  N: glyph(3, '0,.5 3,3.5|0,0 0,4|3,0 3,4'),
  O: glyph(3, O),
  P: glyph(3, '0,0 2.2,0 3,.8 3,1.6 2.2,2.4 0,2.4|0,0 0,4'),
  Q: glyph(3, `${O}|1.8,2.8 3.3,4.3`),
  R: glyph(3, '1.3,2.3 3,4|0,0 2.2,0 3,.8 3,1.5 2.2,2.3 0,2.3|0,0 0,4'),
  S: glyph(2.8, '2.8,0 .8,0 0,.8 0,1.2 .8,2 2,2 2.8,2.8 2.8,3.2 2,4 0,4'),
  T: glyph(2.8, '1.4,0 1.4,4|0,0 2.8,0'),
  U: glyph(3, '0,0 0,3.2 .8,4 2.2,4 3,3.2 3,0'),
  V: glyph(3, '0,0 0,2.5 1.5,4 3,2.5 3,0'),
  W: glyph(4.4, '2.2,.8 2.2,4|0,0 0,3.2 .8,4 3.6,4 4.4,3.2 4.4,0'),
  X: glyph(3, '3,0 3,.5 0,3.5 0,4|0,0 0,.5 3,3.5 3,4'),
  Y: glyph(3, '1.5,2.2 1.5,4|0,0 0,1.4 .8,2.2 2.2,2.2 3,1.4 3,0'),
  Z: glyph(3, '0,0 3,0 3,.5 0,3.5 0,4 3,4'),
  '0': glyph(3, O),
  '1': glyph(1, '0,1 1,0 1,4'),
  '2': glyph(2.8, '0,0 2,0 2.8,.8 2.8,1.2 0,4 2.8,4'),
  '4': glyph(3, '1.6,0 0,1.6 0,2.8 3,2.8|2.2,1.6 2.2,4'),
  '-': glyph(1.4, '0,2 1.4,2'),
  '.': glyph(0, '0,3.9 0,4.2'),
  '&': glyph(3, O),
};

/** A line running beside another one, `d` away. */
export function beside(path: Point[], d: number): Point[] {
  const closed = path.length > 2 && Math.hypot(path[0][0] - path.at(-1)![0], path[0][1] - path.at(-1)![1]) < 1e-6;
  const dir = (a: Point, b: Point): Point => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  return path.map((q, i) => {
    const before = path[i - 1] ?? (closed ? path.at(-2)! : null), after = path[i + 1] ?? (closed ? path[1] : null);
    const u = before ? dir(before, q) : dir(q, after!), v = after ? dir(q, after) : u;
    const mx = u[0] + v[0], my = u[1] + v[1], l = Math.hypot(mx, my) || 1, m: Point = [mx / l, my / l], k = d / Math.max(0.35, m[0] * u[0] + m[1] * u[1]);
    return [q[0] - m[1] * k, q[1] + m[0] * k];
  });
}

export interface Stroke { /** Down the middle of the bundle. */ path: Point[]; wires: Point[][] }
/** Sets a line of text. One unit is the width of a stroke, and the text is 5 units tall. */
export function wire(text: string, count = 5, gap = 0.62, space = 1.6) {
  const strokes: Stroke[] = [];
  let x = 0.5;
  for (const c of text.toUpperCase().normalize('NFD')) {
    const g = G[c];
    if (!g) { x += space; continue; }
    for (const s of g.s) {
      const path = s.map(([a, b]): Point => [x + a, 0.5 + b]);
      // Wires that end on the outline of the letter run right up to it.
      for (const [i, j] of [[0, 1], [s.length - 1, s.length - 2]]) {
        if (s[i][0] === s[j][0] && (s[i][1] === 0 || s[i][1] === 4)) path[i][1] += Math.sign(s[i][1] - s[j][1]) * 0.5;
        if (s[i][1] === s[j][1] && s[i][0] === g.w) path[i][0] += Math.sign(s[i][0] - s[j][0]) * 0.3;
      }
      strokes.push({ path, wires: Array.from({ length: count }, (_, i) => beside(path, count === 1 ? 0 : ((i / (count - 1)) - 0.5) * (1 - 0.5 / count))) });
    }
    x += g.w + 1 + gap;
  }
  return { strokes, width: x - gap - 0.5, height: 5 };
}
