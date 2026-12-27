// Chat messages. The painted gaps are records the new engine missed. Clicking one brings it back.
import * as THREE from 'three';
import { clamp, ease, flat, mesh, noise, paint, paintMaterial, peg, solid, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 47, w: 5, h: 5.4, lift: 0, sun: [-48, 34],
  wide: { x: 0.45, y: 0.02, fw: 0.5, fh: 0.8 },
  tall: { x: 0, y: 0.25, fw: 0.94, fh: 0.62 },
};

/** A speech bubble lying flat, with its tail at the bottom left or right. */
function bubble(w: number, d: number, right: boolean, grow = 0) {
  const r = 0.3 + grow, e = right ? 1 : -1, W = w / 2 + grow, D = d / 2 + grow, s = new THREE.Shape();
  s.moveTo(-e * (W - r), -D);
  s.lineTo(e * (W - 0.95), -D);
  s.lineTo(e * (W - 0.32), -D - 0.36);
  s.lineTo(e * (W - 0.38), -D);
  s.quadraticCurveTo(e * W, -D, e * W, -D + r);
  s.lineTo(e * W, D - r);
  s.quadraticCurveTo(e * W, D, e * (W - r), D);
  s.lineTo(-e * (W - r), D);
  s.quadraticCurveTo(-e * W, D, -e * W, D - r);
  s.lineTo(-e * W, -D + r);
  s.quadraticCurveTo(-e * W, -D, -e * (W - r), -D);
  return s;
}

export function build(): Piece {
  const group = new THREE.Group();
  const white = solid('#ffffff'), dark = solid('#0f3d2e'), found = solid('#e4502e');
  const lines = [solid('#b9c6d6'), solid('#5f8a78'), solid('#ffd0c0')];
  const missing: { m: THREE.Group; gap: THREE.Mesh; mark: THREE.Object3D; back: boolean; t: number }[] = [], others: THREE.Group[] = [];
  const gap = paintMaterial('#ffffff');
  let n = 0;
  for (let col = 0; col < 2; col++) for (let row = 0; row < 8; row++, n++) {
    const right = noise(n, 3) > 0.55, w = 2.1 + noise(n, 5) * 1.5, d = noise(n, 9) > 0.72 ? 1.3 : 0.86;
    const lost = [1, 4, 6, 9, 10, 13, 15].includes(n);
    const x = (col ? 2.55 : -2.55) + (right ? 1 : -1) * (2.2 - w / 2), z = (row - 3.4) * 1.45;
    
    const g = new THREE.Group(), H = 0.34;
    const body = mesh(new THREE.ExtrudeGeometry(bubble(w, d, right), { depth: H, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 3, curveSegments: 10 }).rotateX(-Math.PI / 2), lost ? found : right ? dark : white);
    g.add(body);
    const rows = d > 1 ? 2 : 1;
    for (let r = 0; r < rows; r++) {
      const lw = (w - 0.8) * (r === rows - 1 ? 0.55 + noise(n, 4) * 0.4 : 1);
      const bar = mesh(flat(lw, 0.13, -w / 2 + 0.4 + lw / 2, (r - (rows - 1) / 2) * 0.4), lines[lost ? 2 : right ? 1 : 0]);
      bar.position.y = H + 0.06;
      bar.castShadow = false;
      g.add(bar);
    }
    g.position.set(x, 0.05, z);
    group.add(g);
    if (lost) {
      const outer = bubble(w, d, right, 0.06);
      outer.holes.push(new THREE.Path(bubble(w, d, right, -0.06).getPoints(8)));
      group.add(paint(new THREE.ShapeGeometry(outer, 10).rotateX(-Math.PI / 2).translate(x, 0, z), gap, 3));
      // An unseen patch the size of the message, so the whole gap can be clicked.
      const patch = new THREE.Mesh(flat(w + 0.3, d + 0.4, x, z), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
      patch.position.y = 0.02;
      group.add(patch);
      missing.push({ m: g, gap: patch, mark: peg(group, x, 0.3, z), back: false, t: 0 });
    } else others.push(g);
  }
  let cheer = 9, touched = false;
  const left = () => missing.filter((q) => !q.back);
  const find = (q?: (typeof missing)[number]) => {
    if (!q || q.back) return;
    q.back = touched = true;
    tick();
    if (!left().length) cheer = -0.7;
  };
  return {
    group,
    targets: missing.map((q) => q.gap),
    tap(m) { find(missing.find((q) => q.gap === m)); },
    can: (m) => !missing.find((q) => q.gap === m)!.back,
    tags: [{
      label: () => (left().length ? 'Find' : 'Again'),
      on: () => (left()[0] ?? missing[0]).mark,
      press() { if (left().length) find(left()[0]); else { touched = true; missing.forEach((q) => { q.back = false; }); tick(); } },
    }],
    status: () => (!touched ? '' : left().length ? `${missing.length - left().length} of ${missing.length} found` : `All ${missing.length} found`),
    update({ p, dt }) {
      if (!touched) missing.forEach((q, i) => { q.back = p > 0.6 + i * 0.055; });
      cheer += dt;
      for (const q of missing) {
        q.t = clamp(q.t + (q.back ? dt : -dt) * 2.4);
        const t = ease(q.t);
        q.gap.visible = !q.back;
        q.m.visible = q.t > 0.001;
        q.m.position.y = 0.05 + (1 - t) * 5;
        q.m.rotation.z = (1 - t) * 0.5;
      }
      // One wave through every message when the last gap is filled.
      for (const g of [...others, ...missing.map((q) => q.m)]) {
        const t = cheer - (g.position.z + 5) * 0.07;
        if (t > 0 && t < 0.5) g.position.y = 0.05 + Math.sin(t * Math.PI * 2) * 0.55;
        else if (others.includes(g)) g.position.y = 0.05;
      }
    },
  };
}
