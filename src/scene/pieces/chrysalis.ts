// The capstone board, the inside of its FPGA laid out on the ground, and a chipping sparrow for it to listen to.
import * as THREE from 'three';
import { cells } from '../../scripts/tiles';
import { Crowd, box, chase, clamp, during, mesh, peg, picture, solid, type Assets, type Piece } from '../kit';
import { chirp, talking, traffic } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 42, w: 5.6, h: 5.6, lift: 0.95, sun: [-52, 36],
  wide: { x: 0.43, y: -0.01, fw: 0.52, fh: 0.76 },
  title: { wide: { x: -0.925, y: 0, w: 0.86 }, tall: { x: -0.9, y: -0.2, w: 1.5 } },
  tall: { x: 0.02, y: 0.24, fw: 0.94, fh: 0.6, h: 6.3 },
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

/** A chipping sparrow: rust cap, dark line through the eye, grey chest. */
function sparrow() {
  const g = new THREE.Group(), grey = solid('#c9c6c4'), brown = solid('#8a5a3c'), rust = solid('#b8431f'), dark = solid('#221a1c'), pale = solid('#f4efe8');
  const part = (r: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, m: THREE.Material, turn = 0) => {
    const o = mesh(new THREE.SphereGeometry(r, 22, 16), m);
    o.scale.set(sx, sy, sz);
    o.position.set(x, y, z);
    o.rotation.z = turn;
    g.add(o);
    return o;
  };
  part(0.5, 1.25, 0.95, 0.95, 0, 0.78, 0, grey, 0.28);
  part(0.46, 1.25, 0.8, 0.9, -0.1, 0.9, 0, brown, 0.3);
  part(0.33, 1, 0.98, 0.95, 0.5, 1.32, 0, pale);
  part(0.325, 1, 0.62, 0.97, 0.46, 1.48, 0, rust, 0.1);
  for (const z of [0.3, -0.3]) {
    part(0.045, 1, 1, 1, 0.64, 1.37, z * 0.93, dark);
    part(0.12, 1.9, 0.2, 0.3, 0.48, 1.37, z * 0.98, dark);
    part(0.4, 1.15, 0.6, 0.24, -0.16, 0.92, z * 1.36, brown, 0.42);
    const leg = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.42, 6).translate(0.05, 0.21, z * 0.5), solid('#d08a5a'));
    g.add(leg);
  }
  const beak = mesh(new THREE.ConeGeometry(0.09, 0.26, 10).rotateZ(-Math.PI / 2).translate(0.93, 1.3, 0), dark);
  const tail = mesh(new THREE.BoxGeometry(0.85, 0.07, 0.28).translate(-0.4, 0, 0), brown);
  tail.position.set(-0.45, 0.72, 0);
  tail.rotation.z = 0.24;
  g.add(beak, tail);
  return g;
}

export function build(assets: Assets): Piece {
  const group = new THREE.Group();
  const board = makeBoard(assets.board);
  board.position.set(0.2, 1.7, -3.1);
  group.add(board);

  // One block for each group of eight logic cells. Its height is how many of them are used.
  const tiles = new Map<number, number[]>();
  for (const c of cells) {
    const k = c.y * 32 + c.x, n = tiles.get(k) ?? [0, 0, 0, 0, 0];
    n[c.owner] += c.slot === 8 ? 8 : 1;
    tiles.set(k, n);
  }
  const colours = ['#ffffff', '#0f3d2e', '#e2ff3d', '#e4502e', '#e4502e'].map((c) => new THREE.Color(c)), hot = new THREE.Color('#e4502e'), c = new THREE.Color();
  const list = [...tiles].map(([k, n]) => {
    const used = Math.min(8, n.reduce((a, b) => a + b)), owner = n.indexOf(Math.max(...n));
    return { x: ((k % 32) - 12.5) * 0.27, z: (15.5 - Math.floor(k / 32)) * 0.155, u: (k % 32) / 25, used, owner, wait: Math.hypot((k % 32) - 12.5, Math.floor(k / 32) - 15.5) / 21 };
  });
  const field = new Crowd(new THREE.BoxGeometry(0.235, 1, 0.13).translate(0, 0.5, 0), solid('#ffffff', { roughness: 0.6 }), list.length);
  list.forEach((t, i) => field.setColorAt(i, colours[t.owner]));
  field.position.set(-0.2, 0, 1.7);
  field.scale.z = 0.82;
  group.add(field);

  const bird = sparrow();
  bird.scale.setScalar(1.05);
  bird.position.set(-3, 0, 5);
  bird.rotation.y = -0.45;
  group.add(bird);
  // The other two sounds to play it: somebody talking, and a car.
  const ink = solid('#1a1023'), talk = new THREE.Group(), car = new THREE.Group();
  const says = new THREE.Shape([[-0.75, -0.42], [-0.3, -0.42], [-0.5, -0.85], [0.15, -0.42], [0.75, -0.42], [0.75, 0.5], [-0.75, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)));
  talk.add(mesh(new THREE.ExtrudeGeometry(says, { depth: 0.22, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.05, bevelSegments: 3 }).translate(0, 0.95, -0.11), solid('#ffffff')));
  for (const x of [-0.36, 0, 0.36]) talk.add(mesh(new THREE.SphereGeometry(0.11, 14, 10).translate(x, 1, 0.17), ink));
  const paintwork = solid('#8cc0ff', { roughness: 0.4 });
  const low = box(1.75, 0.42, 0.85, paintwork), top = box(0.95, 0.4, 0.75, solid('#22304a', { roughness: 0.25 }));
  low.position.y = 0.2; top.position.set(-0.08, 0.6, 0);
  car.add(low, top);
  for (const x of [-0.52, 0.52]) for (const z of [-0.42, 0.42]) car.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 20).rotateX(Math.PI / 2).translate(x, 0.22, z), ink));
  talk.position.set(-0.1, 0, 5.1);
  talk.rotation.y = -0.2;
  car.position.set(2.9, 0, 5.1);
  car.rotation.y = 0.35;
  group.add(talk, car);
  // The recorder it wakes up, with a light on the front.
  const recorder = new THREE.Group(), lamp = solid('#e4502e', { emissive: '#ff3010', emissiveIntensity: 0 });
  recorder.add(mesh(new THREE.BoxGeometry(1.25, 1.5, 0.5).translate(0, 0.75, 0), solid('#0f3d2e')));
  recorder.add(mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.06, 20).rotateX(Math.PI / 2).translate(0, 1.05, 0.27), solid('#1a1023')));
  const light = mesh(new THREE.SphereGeometry(0.13, 16, 12).translate(0, 0.42, 0.26), lamp);
  recorder.add(light);
  recorder.position.set(4.35, 0, 2.6);
  recorder.rotation.y = -0.25;
  group.add(recorder);

  // A sound runs through the audio blocks first, then the neural network, and then there's an answer.
  const sounds = [{ play: chirp, long: 1.3, yes: true }, { play: talking, long: 1.3, yes: false }, { play: traffic, long: 1.8, yes: false }];
  const now = () => performance.now() / 1000, things = [bird, talk, car];
  let heard = -1, from = -99, wake = 0;
  const listen = (k: number) => { heard = k; from = now(); sounds[k].play(); };
  const DONE = 2.1;
  return {
    group,
    targets: things,
    tap(m) { listen(things.indexOf(m as THREE.Group)); },
    tags: [
      { label: 'Sparrow', on: peg(bird, 0, 1.75, 0), press: () => listen(0) },
      { label: 'Talking', on: peg(talk, 0, 1.5, 0), press: () => listen(1) },
      { label: 'Traffic', on: peg(car, 0, 1, 0), press: () => listen(2) },
    ],
    status: () => (heard < 0 ? '' : now() - from < DONE ? 'Listening' : sounds[heard].yes ? 'Sparrow detected, recorder on' : 'No sparrow, recorder off'),
    update({ p, time, dt }) {
      const since = now() - from;
      const grow = 0.45 + p * 1.1, on = heard >= 0 && since < DONE + 0.4;
      list.forEach((t, i) => {
        let h = 0.03 + (t.used / 8) * (t.owner === 2 ? 1.15 : 0.62) * during(grow, t.wait * 0.7, t.wait * 0.7 + 0.35), glow = 0;
        if (on) {
          const audio = t.owner === 0, start = audio ? 0.1 : 0.9, sweep = (since - start) * 1.1 - t.u;
          const wave = Math.exp(-((sweep / 0.13) ** 2)), jitter = 0.5 + 0.5 * Math.sin(t.z * (heard === 0 ? 9 : 3) + since * (heard === 0 ? 42 : 16));
          h += wave * (audio ? 1.3 * jitter : 0.9) * (t.used / 8);
          glow = wave;
        }
        field.put(i, t.x, 0, t.z, 1, h, 1);
        field.setColorAt(i, c.copy(colours[t.owner]).lerp(hot, glow * 0.75));
      });
      field.done();
      field.instanceColor!.needsUpdate = true;
      const yes = heard >= 0 && sounds[heard].yes && since > DONE && since < DONE + 6;
      wake = chase(wake, yes ? 1 : 0, 9, dt);
      lamp.emissiveIntensity = wake * (1.3 + 0.7 * Math.sin(time * 7));
      recorder.position.y = yes ? Math.abs(Math.sin(clamp((since - DONE) * 1.4) * Math.PI)) * 0.5 : 0;
      const sing = heard === 0 && since < 1.3;
      bird.position.y = sing ? Math.abs(Math.sin(since * 14)) * 0.1 : Math.max(0, Math.sin(time * 1.3) - 0.93) * 3;
      bird.rotation.z = sing ? 0.12 : 0;
      talk.position.y = heard === 1 && since < 1.3 ? Math.abs(Math.sin(since * 12)) * 0.12 : 0;
      car.position.y = heard === 2 && since < 1.8 ? Math.abs(Math.sin(since * 20)) * 0.04 : 0;
      board.rotation.set(0.5 - p * 0.18, -0.3 + p * 0.34, 0.03 * Math.sin(time * 0.7));
      board.position.y = 2.1 + 0.08 * Math.sin(time * 0.9);
    },
  };
}
