// Three tasks sharing one processor. The blocks are placed by the same scheduler the project page uses.
import * as THREE from 'three';
import { schedule } from '../../scripts/edf';
import { box, flat, mesh, paint, solid, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 40, w: 5.8, h: 3.8, lift: 0.4, sun: [-55, 35],
  wide: { x: 0.4, y: 0, fw: 0.56, fh: 0.8 },
  tall: { x: 0, y: 0.26, fw: 0.94, fh: 0.6 },
};
const colours = ['#ffffff', '#0f3d2e', '#e4502e'];
export function build(): Piece {
  const group = new THREE.Group(), LENGTH = 60, U = 0.18, X = (-LENGTH * U) / 2;
  const { slots } = schedule([{ period: 10, run: 3 }, { period: 15, run: 5 }, { period: 30, run: 8 }], LENGTH);
  const mats = colours.map((c) => solid(c));
  const blocks: { m: THREE.Mesh; at: number; end: number }[] = [];
  for (let i = 0; i < slots.length;) {
    let j = i;
    while (j < slots.length && slots[j] === slots[i]) j++;
    const task = slots[i];
    if (task >= 0) {
      const w = (j - i) * U, m = box(w - 0.06, 0.8, 1.3, mats[task]);
      m.position.set(X + i * U + w / 2, 0, (task - 1) * 1.9);
      blocks.push({ m, at: i, end: j });
      group.add(m);
    }
    i = j;
  }
  for (let r = -1; r <= 1; r++) group.add(paint(flat(LENGTH * U + 0.4, 0.09, 0, r * 1.9 + 0.86), '#ffffff', 3));
  const gate = new THREE.Group(), ink = solid('#1a1023');
  for (const z of [-3.1, 3.1]) { const leg = mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14).translate(0, 0.95, z), ink); gate.add(leg); }
  gate.add(mesh(new THREE.BoxGeometry(0.14, 0.14, 6.34).translate(0, 1.9, 0), ink));
  group.add(gate);
  return {
    group,
    update({ time }) {
      const now = (time * 6) % (LENGTH + 8);
      gate.position.x = X + Math.min(now, LENGTH) * U;
      for (const b of blocks) {
        const on = now >= b.at && now < b.end;
        const goal = on ? 1.5 : now >= b.end ? 1 : 0.35;
        b.m.scale.y += (goal - b.m.scale.y) * 0.16;
      }
    },
  };
}
