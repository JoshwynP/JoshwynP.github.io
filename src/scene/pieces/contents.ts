// The opening court of a story: a small court for every stop, with a small copy of what's on it.
import * as THREE from 'three';
import { chase, copyOf, flat, paint, paintMaterial, peg, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 44, w: 5.7, h: 4.3, lift: 0.4, sun: [-54, 40],
  wide: { x: 0.42, y: 0.03, fw: 0.54, fh: 0.8 },
  tall: { x: 0, y: 0.25, fw: 0.96, fh: 0.62 },
  title: { wide: { x: -0.93, y: 0.04, w: 0.86 }, tall: { x: -0.9, y: -0.2, w: 1.5 } },
};
const W = 3.55, D = 3.5;

/** A small copy, scaled to sit on a patch of the given size. */
export function mini(group: THREE.Group, w: number, d: number, high: number) {
  const holder = new THREE.Group(), c = copyOf(group);
  c.position.set(0, 0, 0);
  c.updateMatrixWorld(true);
  const b = new THREE.Box3();
  // Painted lines and helpers that can't be seen don't count towards its size.
  c.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mat = m.material as THREE.MeshBasicMaterial;
    if (!m.visible || mat.depthTest === false || (mat.transparent && mat.opacity === 0)) { m.visible = false; return; }
    if (m.castShadow) b.expandByObject(m);
  });
  const size = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3());
  const s = Math.min(w / size.x, d / size.z, high / size.y);
  c.scale.multiplyScalar(s);
  c.position.set(-mid.x * s, 0, -mid.z * s);
  holder.add(c);
  return holder;
}

export function build(): Piece {
  const group = new THREE.Group(), white = paintMaterial('#ffffff');
  let list: { id: string; g: THREE.Group; up: number }[] = [], over = -1;
  const piece: Piece = {
    group,
    targets: [],
    tags: [],
    gather(others) {
      piece.tags!.length = 0;
      // Two rows, however many there are.
      const cols = Math.max(3, Math.ceil(others.length / 2)), rows = Math.ceil(others.length / cols);
      group.scale.setScalar(3 / cols);
      list = others.map(({ id, name, surface, group: g }, i) => {
        const x = ((i % cols) - (cols - 1) / 2) * (W + 0.32), z = (Math.floor(i / cols) - (rows - 1) / 2) * (D + 0.4);
        group.add(paint(flat(W, D, x, z), white, 3), paint(flat(W - 0.24, D - 0.24, x, z), surface, 4));
        const holder = new THREE.Group(), pad = new THREE.Mesh(flat(W, D), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
        holder.position.set(x, 0, z);
        pad.position.y = 0.01;
        const m = mini(g, W - 0.75, D - 0.75, 3);
        m.position.z = 0.1;
        holder.add(pad, m);
        piece.tags!.push({ label: name, on: peg(holder, 0, 0, D / 2 + 0.2), press: () => piece.go?.(id) });
        group.add(holder);
        return { id, g: holder, up: 0 };
      });
      piece.targets = list.map((q) => q.g);
    },
    tap(m) { const q = list.find((x) => x.g === m); if (q) piece.go?.(q.id); },
    hover(m) { over = list.findIndex((q) => q.g === m); },
    update({ dt, time }) {
      list.forEach((q, i) => {
        q.up = chase(q.up, i === over ? 1 : 0, 9, dt);
        const m = q.g.children[1];
        m.position.y = q.up * (0.35 + Math.abs(Math.sin(time * 4)) * 0.2);
        m.rotation.y = q.up * Math.sin(time * 1.6) * 0.3;
      });
    },
  };
  return piece;
}
