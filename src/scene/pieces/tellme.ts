// The 27 possible answers for three inputs and three weights of -1, 0 or +1.
// Every column is one answer. The three blocks in front are the weights, and the ball goes to the answer they ask for.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Lettering } from '../../lib/lettering';
import { Crowd, chase, clamp, ease, flat, letterGeometry, mesh, mix, paint, solid, type Assets, peg, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 38, w: 5.8, h: 5, lift: 0.7, sun: [-55, 36],
  wide: { x: 0.45, y: 0, fw: 0.51, fh: 0.82 },
  title: { wide: { x: -0.925, y: 0.05, w: 0.78 }, tall: { x: -0.9, y: -0.2, w: 1.4 } },
  tall: { x: 0, y: 0.26, fw: 0.94, fh: 0.62 },
};
const S = 1.22, NAMES = ['-1', '0', '+1'];
const spot = (k: number) => [((k % 9) - 4) * S, (Math.floor(k / 9) - 1) * S * 1.3 - 1] as const;

export function build(_: Assets, letters: Record<string, Lettering>): Piece {
  const group = new THREE.Group();
  const cols = new Crowd(new THREE.BoxGeometry(0.98, 1, 1.2).translate(0, 0.5, 0), solid('#ffffff', { roughness: 0.6 }), 27);
  const up = new THREE.Color('#ffffff'), down = new THREE.Color('#0f3d2e'), hot = new THREE.Color('#e4502e'), c = new THREE.Color();
  const height = Array(27).fill(1) as number[];
  for (let k = 0; k < 27; k++) {
    const [x, z] = spot(k);
    cols.setColorAt(k, up);
    group.add(paint(flat(1.12, 1.36, x, z), '#ffffff', 3));
  }
  group.add(cols);

  // Three weights to turn. Each block shows its number on top.
  const ink = solid('#1a1023'), faces = [solid('#0f3d2e'), solid('#ffffff'), solid('#e2ff3d')];
  const block = new RoundedBoxGeometry(1.7, 0.8, 1.5, 4, 0.12).translate(0, 0.4, 0);
  const dials = [0, 1, 2].map((i) => {
    const g = new THREE.Group(), body = mesh(block, faces[1]);
    g.add(body);
    const marks = NAMES.map((n) => {
      const l = letters[n], m = new THREE.Mesh(l ? letterGeometry(l).translate(-l.width / 200, 0, 0.36).scale(1.05, 1, 1.05) : new THREE.BufferGeometry(), n === '-1' ? faces[1] : ink);
      m.position.y = 0.815;
      g.add(m);
      return m;
    });
    g.position.set((i - 1) * 2.5, 0, 3.5);
    group.add(g);
    return { g, body, marks, turn: 0 };
  });

  const w = [1, -1, 0], v = [7, -4, 5];
  const ball = new THREE.Vector3(), index = () => (w[0] + 1) * 9 + (w[1] + 1) * 3 + w[2] + 1;
  const start = new THREE.Vector3(), a0 = spot(index()), side = peg(group, 4.1, 0.1, 6.1);
  ball.set(a0[0], 1, a0[1]);
  start.copy(ball);
  let from = index(), to = from, hop = 1, touched = false, wait = 2.4, last = 0;
  const set = (i: number) => {
    w[i] = w[i] === 1 ? -1 : w[i] + 1;
    dials[i].turn = 1;
    // It hops from wherever it is, even halfway through the last hop.
    start.copy(ball);
    from = to; to = index(); hop = 0;
  };
  const show = (n: number) => (n < 0 ? `(−${-n})` : `${n}`);
  return {
    group,
    ball,
    targets: dials.map((d) => d.g),
    tap(m) { set(dials.findIndex((d) => d.g === m)); touched = true; tick(); },
    tags: [
      { label: 'Change', on: () => dials[last % 3].g, up: 1.15, press() { touched = true; tick(); set(last++ % 3); } },
      { label: 'New inputs', on: side, press() { touched = true; tick(); v.forEach((_, i) => { v[i] = Math.floor(Math.random() * 19) - 9; }); } },
    ],
    status: () => `${v.map((n, i) => `${show(n)} × ${show(w[i])}`).join(' + ')} = ${String(v.reduce((a, n, i) => a + n * w[i], 0)).replace('-', '−')}`,
    update({ dt }) {
      wait -= dt;
      if (!touched && wait < 0) { wait = 2.4; set(last++ % 3); }
      hop = clamp(hop + dt / 0.75);
      for (let k = 0; k < 27; k++) {
        const total = v[0] * (Math.floor(k / 9) - 1) + v[1] * ((Math.floor(k / 3) % 3) - 1) + v[2] * ((k % 3) - 1);
        height[k] = chase(height[k], 0.18 + Math.abs(total) * 0.1, 6, dt);
        const [x, z] = spot(k);
        cols.put(k, x, 0, z, 1, height[k], 1);
        cols.setColorAt(k, c.copy(total < 0 ? down : up).lerp(hot, k === to ? ease(clamp(hop * 2 - 1)) : k === from ? 1 - ease(clamp(hop * 2)) : 0));
      }
      cols.done();
      cols.instanceColor!.needsUpdate = true;
      dials.forEach((d, i) => {
        d.turn = clamp(d.turn - dt * 3.5);
        d.g.rotation.x = d.turn * Math.PI * 2;
        d.g.position.y = Math.sin(Math.PI * d.turn) * 0.9;
        d.body.material = faces[w[i] + 1];
        d.marks.forEach((m, k) => { m.visible = k === w[i] + 1; });
      });
      const b = spot(to), t = ease(hop);
      ball.set(mix(start.x, b[0], t), mix(start.y, height[to], t) + Math.sin(Math.PI * hop) * 2.2, mix(start.z, b[1], t));
    },
  };
}
