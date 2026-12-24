// The capstone board, and the inside of its FPGA laid out on the ground.
import * as THREE from 'three';
import { cells } from '../../scripts/tiles';
import { Crowd, during, mesh, picture, solid, type Assets, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 42, w: 5.6, h: 5.2, lift: 0.8, sun: [-52, 36],
  wide: { x: 0.43, y: -0.07, fw: 0.52, fh: 0.8 },
  title: { wide: { x: -0.925, y: 0, w: 0.86 }, tall: { x: -0.9, y: -0.2, w: 1.5 } },
  tall: { x: 0.02, y: 0.24, fw: 0.94, fh: 0.6 },
};

// Parts on the board in millimetres: left, top, right, bottom, height.
const chips = [
  [31, 27.5, 45.2, 41.4, 1.6], [35.2, 46.3, 47, 54.4, 1.4], [38.4, 9.7, 45.7, 17, 1.2], [53.3, 9.8, 58.6, 15.5, 1.8],
  [9.7, 2.6, 14.2, 7.7, 1.3], [24.4, 12.9, 28.8, 18, 1.3], [11.2, 13, 14.9, 18, 1.6], [11.2, 30, 14.9, 35, 1.6],
  [15.2, 56.4, 20, 60.5, 1.6], [66.2, 15.3, 82, 29.4, 2], [6, 49.4, 9.9, 53.6, 3], [54, 48.6, 58.6, 53.4, 2.6],
  [61.6, 31, 64.6, 34.3, 2], [34.3, 21.4, 36.9, 24.6, 1],
];
// Pin headers: left, top, columns, rows, turned sideways.
const headers = [[17.6, 1.5, 2, 1], [25.3, 1.5, 2, 1], [32.3, 1.5, 3, 1], [47.7, 1.5, 4, 2], [60, 1.5, 6, 1], [34.7, 58, 5, 2], [49.3, 60, 3, 1], [58.9, 60, 6, 1], [16.2, 41.4, 1, 2], [1.4, 42, 1, 2]];

export function makeBoard(url: string) {
  const g = new THREE.Group(), W = 84, H = 64, U = 0.1, T = 0.16;
  const face = solid('#ffffff', { map: picture(url), roughness: 0.55 });
  const X = (mm: number) => (mm - W / 2) * U, Z = (mm: number) => (mm - H / 2) * U;

  const outline = new THREE.Shape([[0, 0], [W, 0], [W, H], [0, H]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [x, y] of [[3.9, 4], [80.1, 4], [3.9, 60], [80.1, 60]]) outline.holes.push(new THREE.Path().absarc(x, y, 1.6, 0, Math.PI * 2, true));
  const body = new THREE.ExtrudeGeometry(outline, { depth: T / U, bevelEnabled: false, curveSegments: 20 });
  const at = body.attributes.position, uv = body.attributes.uv;
  for (let i = 0; i < at.count; i++) uv.setXY(i, at.getX(i) / W, 1 - at.getY(i) / H);
  body.rotateX(Math.PI / 2).translate(-W / 2, 0, -H / 2).scale(U, U, U);
  g.add(mesh(body, [face, solid('#173527')]));

  const side = solid('#26262b');
  for (const [l, t, r, b, h] of chips) {
    const geo = new THREE.BoxGeometry((r - l) * U, h * U, (b - t) * U).translate(X((l + r) / 2), (h * U) / 2, Z((t + b) / 2));
    const p = geo.attributes.position, q = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) q.setXY(i, p.getX(i) / U / W + 0.5, 0.5 - p.getZ(i) / U / H);
    g.add(mesh(geo, [side, side, face, side, side, side]));
  }
  const button = mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.16, 24).translate(X(56.4), 0.33, Z(51.3)), side);
  g.add(button);

  const pins = headers.reduce((n, h) => n + h[2] * h[3], 0);
  const bases = new Crowd(new THREE.BoxGeometry(0.25, 0.25, 0.25).translate(0, 0.125, 0), side, pins);
  const metal = new Crowd(new THREE.BoxGeometry(0.066, 0.85, 0.066).translate(0, 0.425, 0), solid('#e3b45a', { roughness: 0.35, metalness: 0.35 }), pins);
  let i = 0;
  for (const [l, t, cols, rows] of headers) for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++, i++) {
    const x = X(l + 1.27 + c * 2.54), z = Z(t + 1.27 + r * 2.54);
    bases.put(i, x, 0, z);
    metal.put(i, x, 0, z);
  }
  g.add(bases, metal);
  return g;
}

export function build(assets: Assets): Piece {
  const group = new THREE.Group();
  const board = makeBoard(assets.board);
  board.position.set(0.5, 1.7, -2.5);
  group.add(board);

  // One block for each group of eight logic cells. Its height is how many of them are used.
  const tiles = new Map<number, number[]>();
  for (const c of cells) {
    const k = c.y * 32 + c.x, n = tiles.get(k) ?? [0, 0, 0, 0, 0];
    n[c.owner] += c.slot === 8 ? 8 : 1;
    tiles.set(k, n);
  }
  const colours = ['#ffffff', '#0f3d2e', '#e2ff3d', '#e4502e', '#e4502e'].map((c) => new THREE.Color(c));
  const list = [...tiles].map(([k, n]) => {
    const used = Math.min(8, n.reduce((a, b) => a + b)), owner = n.indexOf(Math.max(...n));
    return { x: ((k % 32) - 12.5) * 0.27, z: (15.5 - Math.floor(k / 32)) * 0.155, used, owner, wait: Math.hypot((k % 32) - 12.5, Math.floor(k / 32) - 15.5) / 21 };
  });
  const field = new Crowd(new THREE.BoxGeometry(0.235, 1, 0.13).translate(0, 0.5, 0), solid('#ffffff', { roughness: 0.6 }), list.length);
  list.forEach((t, i) => field.setColorAt(i, colours[t.owner]));
  field.position.set(-0.4, 0, 2.6);
  group.add(field);

  return {
    group,
    update({ p, time }) {
      const grow = p * 1.5;
      list.forEach((t, i) => field.put(i, t.x, 0, t.z, 1, 0.03 + (t.used / 8) * (t.owner === 2 ? 1.15 : 0.62) * during(grow, t.wait * 0.7, t.wait * 0.7 + 0.35), 1));
      field.done();
      board.rotation.set(0.5 - p * 0.18, -0.3 + p * 0.34, 0.03 * Math.sin(time * 0.7));
      board.position.y = 2.1 + 0.08 * Math.sin(time * 0.9);
    },
  };
}
