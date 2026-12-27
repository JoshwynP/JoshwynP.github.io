// Three tasks sharing one processor. The blocks come from the same scheduler the project page uses,
// so giving a task more work really can make another one late.
import * as THREE from 'three';
import { schedule } from '../../scripts/edf';
import { box, chase, flat, mesh, paint, peg, solid, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 40, w: 5.9, h: 3.9, lift: 0.4, sun: [-55, 35],
  wide: { x: 0.4, y: 0, fw: 0.56, fh: 0.8 },
  tall: { x: 0, y: 0.26, fw: 0.96, fh: 0.6 },
};
const PERIOD = [10, 15, 30], EASY = [3, 4, 7], MOST = 4, LENGTH = 60, U = 0.18, X = (-LENGTH * U) / 2, GAP = 1.95;

export function build(): Piece {
  const group = new THREE.Group(), run = [...EASY];
  const mats = ['#ffffff', '#0f3d2e', '#e4502e'].map((c) => solid(c)), late = solid('#ffd23f', { emissive: '#c98d00', emissiveIntensity: 0.4 });
  const targets: THREE.Object3D[] = [], pool: THREE.Mesh[] = [], flags: THREE.Group[] = [], ink = solid('#1a1023');
  let blocks: { m: THREE.Mesh; at: number; end: number }[] = [], misses: { task: number; at: number }[] = [];
  for (let r = 0; r < 3; r++) {
    const z = (r - 1) * GAP;
    group.add(paint(flat(LENGTH * U + 0.4, 0.09, 0, z + 0.86), '#ffffff', 3));
    // Deadlines are the short lines across each row.
    for (let t = 0; t <= LENGTH; t += PERIOD[r]) group.add(paint(flat(0.07, 0.42, X + t * U, z + 0.68), '#ffffff', 3));
    const lane = new THREE.Mesh(flat(LENGTH * U, 1.7, 0, z), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    lane.userData.task = r;
    targets.push(lane);
    group.add(lane);
  }
  const lay = () => {
    const s = schedule(PERIOD.map((period, i) => ({ period, run: run[i] })), LENGTH);
    misses = s.misses;
    pool.forEach((m) => { m.visible = false; });
    blocks = [];
    for (let i = 0; i < s.slots.length;) {
      let j = i;
      while (j < s.slots.length && s.slots[j] === s.slots[i]) j++;
      const task = s.slots[i];
      if (task >= 0) {
        const k = blocks.length, w = (j - i) * U - 0.05;
        if (!pool[k]) { pool[k] = box(1, 0.8, 1.25, mats[0]); group.add(pool[k]); targets.push(pool[k]); }
        const m = pool[k];
        m.visible = true;
        m.material = mats[task];
        m.userData.task = task;
        m.scale.x = w;
        m.position.set(X + i * U + w / 2, 0, (task - 1) * GAP);
        blocks.push({ m, at: i, end: j });
      }
      i = j;
    }
    // A flag goes up at every deadline that was missed.
    flags.forEach((f) => { f.visible = false; });
    misses.forEach((q, k) => {
      if (!flags[k]) {
        const f = new THREE.Group(), tri = new THREE.Shape([[0, 0], [0.62, 0.22], [0, 0.44]].map(([x, y]) => new THREE.Vector2(x, y)));
        f.add(box(0.07, 1.7, 0.07, ink), mesh(new THREE.ExtrudeGeometry(tri, { depth: 0.05, bevelEnabled: false }).translate(0, 1.24, 0), late));
        flags.push(f);
        group.add(f);
      }
      flags[k].visible = true;
      flags[k].scale.y = 0.01;
      flags[k].scale.x = q.at === LENGTH ? -1 : 1; // the last one would point off the edge
      flags[k].position.set(X + q.at * U, 0, (q.task - 1) * GAP + 0.68);
    });
  };
  lay();

  const gate = new THREE.Group();
  for (const z of [-3.1, 3.1]) gate.add(mesh(new THREE.BoxGeometry(0.14, 1.9, 0.14).translate(0, 0.95, z), ink));
  gate.add(mesh(new THREE.BoxGeometry(0.14, 0.14, 6.34).translate(0, 1.9, 0), ink));
  group.add(gate);

  let touched = false, now = 0;
  const room = (i: number) => run[i] < EASY[i] + MOST;
  const more = (i: number) => { if (room(i)) { run[i]++; touched = true; tick(); lay(); } };
  const ends = run.map((_, r) => peg(group, X - 0.1, 0.1, (r - 1) * GAP + 0.6)), corner = peg(group, -X - 0.4, 1.1, -GAP - 0.6);
  return {
    group,
    targets,
    can: (m) => room(m.userData.task),
    tap(m) { more(m.userData.task); },
    tags: [
      ...ends.map((on, i) => ({ label: () => (room(i) ? '+1 ms' : 'Max'), name: `+1 ms for task ${i + 1}`, on, press: () => more(i) })),
      { label: () => (touched ? 'Reset' : ''), on: corner, press() { EASY.forEach((n, i) => { run[i] = n; }); touched = false; tick(); lay(); } },
    ],
    status: () => (!touched ? '' : misses.length ? `${misses.length} missed deadline${misses.length > 1 ? 's' : ''}` : 'All deadlines met'),
    update({ dt }) {
      now = (now + dt * 6) % (LENGTH + 8);
      gate.position.x = X + Math.min(now, LENGTH) * U;
      for (const b of blocks) b.m.scale.y = chase(b.m.scale.y, now >= b.at && now < b.end ? 1.6 : now >= b.end ? 1 : 0.4, 9, dt);
      flags.forEach((f) => { if (f.visible) f.scale.y = chase(f.scale.y, 1, 9, dt); });
    },
  };
}
