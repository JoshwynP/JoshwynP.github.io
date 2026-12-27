// Five awards on five stands. Clicking one spins it and says what it was for.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { awards } from '../../data/experience';
import { stands } from '../../data/props';
import type { Lettering } from '../../lib/lettering';
import { chase, clamp, mesh, sign, solid, peg, type Assets, type Piece } from '../kit';
import { tick } from '../sound';
import { makeBall, type Shot } from '../stage';

export const shot: Shot = {
  pitch: 20, w: 5.9, h: 3.8, lift: 2.4, sun: [-116, 42],
  wide: { x: 0.42, y: 0, fw: 0.55, fh: 0.8 },
  ball: { wide: [-0.06, -0.7], tall: [0.84, 0.06] },
  tall: { x: 0, y: 0.27, fw: 0.97, fh: 0.6 },
};
const lathe = (p: number[][], n = 40) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), n);
const raised = (s: THREE.Shape, d = 0.2) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 3 }).translate(0, 0, -d / 2);

function maple() {
  // One half of the leaf, mirrored for the other.
  const half = [[0, 1.5], [0.24, 1.06], [0.5, 1.2], [0.4, 0.56], [0.72, 0.86], [0.79, 0.68], [1.16, 0.74], [1.05, 0.42], [1.2, 0.3], [0.58, -0.2], [0.65, -0.42], [0.07, -0.33], [0.07, -0.85]];
  return new THREE.Shape([...half, ...half.slice(1).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => new THREE.Vector2(x, y)));
}
function star(r: number, k = 0.45) {
  return new THREE.Shape(Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? r * k : r; return new THREE.Vector2(Math.cos(a) * q, Math.sin(a) * q); }));
}

export function build(_: Assets, letters: Record<string, Lettering>): Piece {
  const group = new THREE.Group();
  const gold = solid('#ffc93c', { roughness: 0.3, metalness: 0.2 }), silver = solid('#e7e9f2', { roughness: 0.28, metalness: 0.2 }), red = solid('#e4502e', { roughness: 0.4 }), white = solid('#ffffff', { roughness: 0.5, side: THREE.DoubleSide }), ink = solid('#1a1023'), pink = solid('#ffa3c0', { roughness: 0.5 }), sky = solid('#8cc0ff', { roughness: 0.5 });
  const shapes: (() => THREE.Group)[] = [
    () => { const g = new THREE.Group(), l = mesh(raised(maple(), 0.26), red); l.position.y = 1.12; l.scale.setScalar(0.98); g.add(l, mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.2, 30).translate(0, 0.1, 0), gold)); return g; },
    () => { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.14, 40).rotateX(Math.PI / 2).translate(0, 0.95, 0), silver), mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 40).translate(0, 0.95, 0), gold));
      for (const s of [1, -1]) { const r = mesh(new THREE.BoxGeometry(0.24, 0.95, 0.05), sky); r.position.set(0.24 * s, 1.92, -0.02); r.rotation.z = -0.36 * s; g.add(r); }
      const st = mesh(raised(star(0.32), 0.05), gold); st.position.set(0, 0.95, 0.12); g.add(st, mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.22, 30).translate(0, 0.11, 0), ink)); return g; },
    () => { const g = new THREE.Group(); g.add(mesh(lathe([[0, 0], [0.5, 0], [0.5, 0.12], [0.16, 0.24], [0.11, 0.6], [0.2, 0.78], [0.56, 1.05], [0.66, 1.6], [0.6, 1.6], [0.5, 1.12], [0, 0.9]]), gold));
      for (const s of [1, -1]) { const h = mesh(new THREE.TorusGeometry(0.27, 0.055, 10, 24), gold); h.position.set(0.72 * s, 1.27, 0); g.add(h); }
      const b = makeBall(0.36); b.position.y = 1.66; g.add(b); return g; },
    () => { const g = new THREE.Group(), s = mesh(raised(star(0.85, 0.5), 0.24), gold); s.position.y = 1.16; g.add(s, mesh(new THREE.CylinderGeometry(0.34, 0.46, 0.28, 30).translate(0, 0.14, 0), pink)); return g; },
    () => { const g = new THREE.Group(), roll = mesh(new THREE.CylinderGeometry(0.26, 0.26, 1.7, 26), white), band = mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.26, 26), red); const t = new THREE.Group(); t.add(roll, band); t.rotation.z = 0.7; t.position.y = 0.95; g.add(t, mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.2, 30).translate(0, 0.1, 0), gold)); return g; },
  ];
  // The first award gets the tallest stand, in the middle.
  const places: [number, number, number, THREE.Material][] = [[0, 2.5, 0, white], [-2.3, 1.75, 0.3, sky], [2.3, 1.75, 0.3, pink], [-4.5, 1.05, 0.7, white], [4.5, 1.05, 0.7, sky]];
  const list = places.map(([x, h, z, m], i) => {
    const g = new THREE.Group(), prize = shapes[i](), l = letters[stands[i]];
    g.position.set(x, 0, z);
    g.add(mesh(new RoundedBoxGeometry(2.1, h, 1.9, 3, 0.07).translate(0, h / 2, 0), m));
    if (l) { const s = sign(l, 0.4, ink, 1.78); s.position.set(0, h - 0.62, 0.955); g.add(s); }
    prize.position.y = h;
    prize.scale.setScalar(1.12);
    g.add(prize);
    group.add(g);
    return { g, prize, h, mark: peg(g, 0, h + (i ? 2.15 : 2.75), 0), spin: 0, up: 0, still: i === 0 ? 0 : -0.1 * Math.sign(x) };
  });
  let shown = -1, turn = 0;
  const pick = (i: number) => { const a = list[i]; shown = i; turn = i + 1; a.spin += Math.PI * 2; if (a.up <= 0) a.up = 1; tick(); };
  return {
    group,
    targets: list.map((a) => a.g),
    tap(m) { pick(list.findIndex((a) => a.g === m)); },
    tags: [{ label: 'Details', on: () => list[turn % list.length].mark, press: () => pick(turn % list.length) }],
    status: () => { if (shown < 0) return ''; const a = awards[shown]; return `${a.name}, ${a.when}. ${a.note}.`; },
    update({ dt, time }) {
      list.forEach((a, i) => {
        a.spin = chase(a.spin, 0, 2.6, dt);
        a.up = Math.max(0, a.up - dt * 1.3);
        a.prize.rotation.y = a.still + a.spin + Math.sin(time * 0.8 + i) * 0.16;
        a.prize.position.y = a.h + Math.sin(Math.PI * clamp(a.up)) * 0.9;
      });
    },
  };
}
