// The 27 possible answers for three inputs and three weights of -1, 0 or +1.
// Every column is one answer, and the ball lands on the one the weights ask for.
import * as THREE from 'three';
import { Crowd, clamp, ease, flat, mix, paint, solid, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 38, w: 5.8, h: 4.2, lift: 0.9, sun: [-55, 36],
  wide: { x: 0.45, y: 0, fw: 0.51, fh: 0.8 },
  title: { wide: { x: -0.925, y: 0.05, w: 0.78 }, tall: { x: -0.9, y: -0.2, w: 1.4 } },
  tall: { x: 0, y: 0.26, fw: 0.94, fh: 0.6 },
};
const S = 1.22;
const spot = (k: number) => [((k % 9) - 4) * S, (Math.floor(k / 9) - 1) * S * 1.35] as const;

export function build(): Piece {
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
  const ball = new THREE.Vector3();
  const picks = [21, 4, 15, 8, 25, 11];
  let from = 21, to = 21, hop = 1, turn = 0;
  return {
    group,
    ball,
    update({ time, dt }) {
      const v = [7 + 5 * Math.sin(time * 0.5), -4 + 6 * Math.sin(time * 0.37 + 1), 9 * Math.cos(time * 0.43)];
      const beat = Math.floor(time / 2.2) % picks.length;
      if (beat !== turn) { turn = beat; from = to; to = picks[beat]; hop = 0; }
      hop = clamp(hop + dt / 0.75);
      for (let k = 0; k < 27; k++) {
        const total = v[0] * (Math.floor(k / 9) - 1) + v[1] * ((Math.floor(k / 3) % 3) - 1) + v[2] * ((k % 3) - 1);
        height[k] = 0.18 + Math.abs(total) * 0.105;
        const [x, z] = spot(k);
        cols.put(k, x, 0, z, 1, height[k], 1);
        cols.setColorAt(k, c.copy(total < 0 ? down : up).lerp(hot, k === to ? ease(clamp(hop * 2 - 1)) : k === from ? 1 - ease(clamp(hop * 2)) : 0));
      }
      cols.done();
      cols.instanceColor!.needsUpdate = true;
      const a = spot(from), b = spot(to), t = ease(hop);
      ball.set(mix(a[0], b[0], t), mix(height[from], height[to], t) + Math.sin(Math.PI * hop) * 2.2, mix(a[1], b[1], t));
    },
  };
}
