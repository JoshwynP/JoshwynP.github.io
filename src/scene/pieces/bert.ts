// A systolic array: a grid of small multipliers that pass numbers to their neighbours, one step at a time.
import * as THREE from 'three';
import { Crowd, chase, peg, solid, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 40, w: 5.4, h: 4.6, lift: 0.5, sun: [-55, 35],
  wide: { x: 0.42, y: -0.02, fw: 0.54, fh: 0.86 },
  tall: { x: 0, y: 0.26, fw: 0.92, fh: 0.6 },
};
export function build(): Piece {
  const group = new THREE.Group(), N = 8, S = 1.08;
  const cells = new Crowd(new THREE.BoxGeometry(0.86, 1, 0.86).translate(0, 0.5, 0), solid('#ffffff', { roughness: 0.6 }), N * N);
  const low = new THREE.Color('#ffffff'), high = new THREE.Color('#e4502e'), warm = new THREE.Color('#e2ff3d'), c = new THREE.Color();
  for (let i = 0; i < N * N; i++) cells.setColorAt(i, low);
  group.add(cells);
  // Each pulse starts at one square and moves right and down, the way data moves through the real thing.
  const pulses: { x: number; y: number; t: number; mine: boolean }[] = [];
  const lift = Array(N * N).fill(0) as number[];
  let wait = 0.4, over = -1;
  const send = (i: number, mine = true) => { pulses.push({ x: i % N, y: Math.floor(i / N), t: -1, mine }); if (mine) { wait = 5; tick(); } };
  return {
    group,
    targets: [cells],
    tap(_, hit) { send(hit.instanceId ?? 0); },
    hover(m, hit) { over = m ? hit?.instanceId ?? -1 : -1; },
    tags: [{ label: 'Send', on: peg(group, -3.5 * S, 0.5, -3.5 * S), press: () => send(0) }],
    update({ dt }) {
      wait -= dt;
      if (wait < 0) { send(0, false); wait = 3.4; }
      for (let k = pulses.length - 1; k >= 0; k--) if ((pulses[k].t += dt * 6.5) > 17) pulses.splice(k, 1);
      for (let i = 0; i < N * N; i++) {
        const x = i % N, y = Math.floor(i / N);
        let a = 0, hot = 0;
        for (const q of pulses) {
          if (x < q.x || y < q.y) continue;
          const v = Math.exp(-(((x - q.x + y - q.y - q.t) / 1.15) ** 2));
          if (v > a) { a = v; hot = q.mine ? 1 : 0; }
        }
        lift[i] = chase(lift[i], a, 30, dt);
        cells.put(i, (x - 3.5) * S, 0, (y - 3.5) * S, 1, 0.3 + lift[i] * (hot ? 1.9 : 1.3) + (over === i ? 0.3 : 0), 1);
        cells.setColorAt(i, c.copy(low).lerp(hot ? warm : high, lift[i]));
      }
      cells.done();
      cells.instanceColor!.needsUpdate = true;
    },
  };
}
