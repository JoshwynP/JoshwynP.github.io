// The opening court of a story: a tile for every stop, with a small copy of what's on it and its name along the front.
import * as THREE from 'three';
import { surfaces, type SurfaceId } from '../../data/surfaces';
import type { Lettering } from '../../lib/lettering';
import { chase, clamp, copyOf, ease, letterGeometry, mesh, roundedRect, slab, solid, type Assets, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 43, w: 6.1, h: 4.9, lift: 0.5, sun: [-50, 46],
  wide: { x: 0.43, y: 0.08, fw: 0.53, fh: 0.9 },
  tall: { x: 0, y: 0.25, fw: 0.96, fh: 0.62, w: 4.1, h: 6.5 },
};
const W = 3.8, D = 4.2, HIGH = 0.34, GAP = 0.3;
/** Room between the rows, so tall things don't cover the names behind them. */
const ROW = 0.85;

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
  b.min.y = 0; // some scenes keep spare parts under the ground
  const size = b.getSize(new THREE.Vector3()), mid = b.getCenter(new THREE.Vector3());
  const s = Math.min(w / size.x, d / size.z, high / size.y);
  c.scale.multiplyScalar(s);
  c.position.set(-mid.x * s, 0, -mid.z * s);
  holder.add(c);
  return holder;
}

/** A thick tile with rounded corners, standing on the ground. */
export const tileShape = (w: number, d: number, high: number) => slab(roundedRect(w - 0.1, d - 0.1, 0.2), high - 0.1, 0.05).translate(0, 0.05, 0);

/** A word lying on top of a tile, starting at x with its baseline at z. It's stretched so it doesn't look squashed from the front. */
export function label(l: Lettering, size: number, colour: string, x: number, y: number, z: number, widest = Infinity) {
  const s = Math.min(size, (widest / l.width) * 100);
  const m = new THREE.Mesh(letterGeometry(l), new THREE.MeshBasicMaterial({ color: colour }));
  m.scale.set(s, 1, s * 1.36);
  m.position.set(x, y + 0.012, z);
  return m;
}

export function build(_: Assets, letters: Record<string, Lettering>): Piece {
  const group = new THREE.Group();
  let list: { id: string; g: THREE.Group; toy: THREE.Group; up: number }[] = [], over = -1, since = 0;
  const piece: Piece = {
    group,
    targets: [],
    gather(others) {
      const shape = tileShape(W, D, HIGH);
      list = others.map(({ id, name, year, surface, group: g }) => {
        const holder = new THREE.Group(), { ground, ink } = surfaces[surface as SurfaceId], l = letters[name], y = letters[year];
        const toy = mini(g, W - 0.8, D - 1.8, 2.15);
        toy.position.set(0, HIGH, -0.42);
        holder.add(mesh(shape, solid(ground, { roughness: 0.55 })), toy);
        if (y) holder.add(label(y, 0.24, ink, -W / 2 + 0.29, HIGH, D / 2 - 0.27));
        if (l) holder.add(label(l, 0.46, ink, -W / 2 + 0.27, HIGH, D / 2 - (y ? 0.7 : 0.3), W - 0.54));
        group.add(holder);
        return { id, g: holder, toy, up: 0 };
      });
      piece.targets = list.map((q) => q.g);
    },
    // Two rows on a wide screen, two columns on a phone.
    arrange(tall) {
      const cols = tall ? 2 : Math.max(3, Math.ceil(list.length / 2)), rows = Math.ceil(list.length / cols);
      group.scale.setScalar(tall ? Math.min(1, 3 / rows) : 3 / cols);
      list.forEach((q, i) => q.g.position.set(((i % cols) - (cols - 1) / 2) * (W + GAP), 0, (Math.floor(i / cols) - (rows - 1) / 2) * (D + ROW)));
    },
    tap(m) { const q = list.find((x) => x.g === m); if (q) piece.go?.(q.id); },
    hover(m) { over = list.findIndex((q) => q.g === m); },
    update({ dt, time }) {
      since += dt;
      list.forEach((q, i) => {
        // The tiles are dealt out one after another when the page opens.
        const t = ease(clamp((since - 0.1 - i * 0.09) / 0.55));
        q.up = chase(q.up, i === over ? 1 : 0, 10, dt);
        q.g.position.y = (1 - t) * 1.6 + q.up * 0.5;
        q.g.scale.setScalar(Math.max(0.001, t));
        q.toy.rotation.y = q.up * Math.sin(time * 1.3) * 0.22;
      });
    },
  };
  return piece;
}
