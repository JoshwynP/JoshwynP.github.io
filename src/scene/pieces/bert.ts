// A systolic array: a grid of small multipliers that pass numbers to their neighbours, one step at a time.
import * as THREE from 'three';
import { Crowd, solid, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 40, w: 5.4, h: 4.6, lift: 0.5, sun: [-55, 35],
  wide: { x: 0.42, y: -0.02, fw: 0.54, fh: 0.86 },
  tall: { x: 0, y: 0.26, fw: 0.92, fh: 0.6 },
};
export function build(): Piece {
  const group = new THREE.Group(), N = 8, S = 1.08;
  const cells = new Crowd(new THREE.BoxGeometry(0.86, 1, 0.86).translate(0, 0.5, 0), solid('#ffffff', { roughness: 0.6 }), N * N);
  const low = new THREE.Color('#ffffff'), high = new THREE.Color('#e4502e'), c = new THREE.Color();
  for (let i = 0; i < N * N; i++) cells.setColorAt(i, low);
  group.add(cells);
  return {
    group,
    update({ time }) {
      const wave = (time * 3.4) % 24;
      for (let i = 0; i < N * N; i++) {
        const x = i % N, y = Math.floor(i / N), a = Math.exp(-(((x + y - wave + 3) / 1.25) ** 2));
        cells.put(i, (x - 3.5) * S, 0, (y - 3.5) * S, 1, 0.3 + a * 1.5, 1);
        cells.setColorAt(i, c.copy(low).lerp(high, a));
      }
      cells.done();
      cells.instanceColor!.needsUpdate = true;
    },
  };
}
