// The small models around the chip, one for each job, project and part of school. Each stands on a white
// ceramic tile 1 unit wide and 0.78 deep, with x to the right, y towards the top of the page and z up.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import screenshot from '../assets/projects/clearcourse.jpg';

export const DEPTH = 0.78, THICK = 0.055;
export interface Model { group: THREE.Group; /** Moves it. `t` is in seconds and `on` goes from 0 to 1 as it's picked out. */ move?: (t: number, on: number) => void }

const std = (color: number, roughness: number, metalness = 0, more: THREE.MeshPhysicalMaterialParameters = {}) => new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...more });
/** Bright metal keeps its colour instead of burning out to yellow. */
export const holdColour = (m: { fragmentShader: string }) => { m.fragmentShader = m.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight /= max(1.0, max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)) * 1.04);\n#include <opaque_fragment>'); };
const M = {
  white: std(0xe9e2d8, 0.42, 0, { clearcoat: 0.35, clearcoatRoughness: 0.3 }),
  gold: std(0xf0a83c, 0.32, 1),
  steel: std(0xc3c7d0, 0.28, 1),
  black: std(0x14101f, 0.36, 0, { clearcoat: 0.6, clearcoatRoughness: 0.2 }),
  rubber: std(0x17141d, 0.8),
  violet: std(0x5a2bd6, 0.26, 0.55, { iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessMinimum: 260, iridescenceThicknessMaximum: 260 }),
  blue: std(0x2a86ea, 0.28, 0.35, { clearcoat: 0.6 }),
  copper: std(0xd9773a, 0.3, 1),
  kraft: std(0xcf9a5c, 0.75),
  green: std(0x0f5a3a, 0.38, 0, { clearcoat: 0.5 }),
  ball: std(0xd3ea3c, 0.85),
  court: std(0x2c55c8, 0.7),
  glow: new THREE.MeshBasicMaterial({ color: 0x9fe4ff }),
};
for (const m of [M.gold, M.copper, M.steel]) m.onBeforeCompile = holdColour;
type Mat = keyof typeof M;

/** Collects shapes by material, so a model is only a few meshes. */
class Kit {
  parts = new Map<Mat, THREE.BufferGeometry[]>();
  add(mat: Mat, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
    this.parts.set(mat, [...(this.parts.get(mat) ?? []), g]);
    return this;
  }
  /** A box standing on z. */
  box(mat: Mat, w: number, d: number, h: number, x = 0, y = 0, z = 0, r = 0.012, rx = 0, ry = 0, rz = 0) { return this.add(mat, new RoundedBoxGeometry(w, d, h, 3, Math.min(r, w / 2.01, d / 2.01, h / 2.01)), x, y, z + (rx || ry ? 0 : h / 2), rx, ry, rz); }
  /** An upright cylinder standing on z. */
  can(mat: Mat, r: number, h: number, x = 0, y = 0, z = 0, r2 = r, n = 40) { return this.add(mat, new THREE.CylinderGeometry(r2, r, h, n).rotateX(Math.PI / 2), x, y, z + h / 2); }
  ring(mat: Mat, r: number, t: number, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { return this.add(mat, new THREE.TorusGeometry(r, t, 14, 56), x, y, z, rx, ry, rz); }
  ball(mat: Mat, r: number, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) { return this.add(mat, new THREE.SphereGeometry(r, 32, 20).scale(sx, sy, sz), x, y, z); }
  /** A turned shape, from [radius, height] points. */
  turn(mat: Mat, points: [number, number][], x = 0, y = 0, z = 0, n = 48) { return this.add(mat, new THREE.LatheGeometry(points.map(([a, b]) => new THREE.Vector2(a, b)), n).rotateX(Math.PI / 2), x, y, z); }
  tube(mat: Mat, points: [number, number, number][], r: number, closed = false) { return this.add(mat, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((q) => new THREE.Vector3(...q)), closed, 'catmullrom', 0.3), 40, r, 10, closed)); }
  build() {
    const g = new THREE.Group();
    for (const [mat, list] of this.parts) { const m = new THREE.Mesh(mergeGeometries(list), M[mat]); m.castShadow = m.receiveShadow = mat !== 'glow'; g.add(m); }
    return g;
  }
}
const part = (fill: (k: Kit) => void, x = 0, y = 0, z = 0) => { const k = new Kit(); fill(k); const g = k.build(); g.position.set(x, y, z); return g; };
const paint = (w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) => {
  const e = document.createElement('canvas'); e.width = w; e.height = h;
  const c = e.getContext('2d')!; draw(c);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { t, redraw: () => { draw(c); t.needsUpdate = true; } };
};
/** A flat picture that gives off its own light. */
const screen = (t: THREE.Texture, w: number, h: number) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, toneMapped: false }));
const group = (...m: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...m); return g; };
const wave = (x: number) => x - Math.floor(x);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const { sin, cos, PI, abs, max, min } = Math;

export const models: Record<string, () => Model> = {
  // Chat messages coming off a phone, to a magnet.
  'magnet-forensics'() {
    const face = paint(256, 512, (c) => {
      c.fillStyle = '#160b30'; c.fillRect(0, 0, 256, 512);
      c.fillStyle = '#f1ece4'; c.beginPath(); c.arc(44, 46, 20, 0, 7); c.fill(); c.fillRect(78, 34, 90, 11); c.fillStyle = '#8a78b8'; c.fillRect(78, 54, 56, 8);
      [[0, 96, 150], [1, 156, 120], [0, 216, 176], [1, 296, 150], [1, 356, 96], [0, 416, 140]].forEach(([me, y, w], i) => {
        c.beginPath(); c.roundRect(me ? 236 - w : 20, y, w, 46, 18);
        if (i === 2 || i === 4) { c.setLineDash([8, 7]); c.lineWidth = 4; c.strokeStyle = '#eec277'; c.stroke(); c.setLineDash([]); } else { c.fillStyle = me ? '#2f8cf0' : '#4a3486'; c.fill(); }
      });
    });
    const phone = part((k) => k.box('steel', 0.38, 0.05, 0.74, 0, 0, -0.37, 0.024).box('black', 0.355, 0.054, 0.715, 0, 0, -0.3575, 0.026));
    const glass = screen(face.t, 0.33, 0.68); glass.rotation.x = PI / 2; glass.position.y = -0.0285; phone.add(glass);
    phone.position.set(-0.2, 0.02, 0.4); phone.rotation.set(-0.32, 0, 0.16);
    const magnet = part((k) => {
      const arch = (r0: number, r1: number) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, 0, PI, false); s.lineTo(-r1, -0.15); s.lineTo(-r0, -0.15); s.lineTo(-r0, 0); s.absarc(0, 0, r0, PI, 0, true); s.lineTo(r0, -0.15); s.lineTo(r1, -0.15); return new THREE.ExtrudeGeometry(s, { depth: 0.11, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 28 }); };
      k.add('violet', arch(0.075, 0.18)); for (const x of [-1, 1]) k.box('steel', 0.118, 0.1, 0.125, x * 0.1275, -0.2, -0.0075, 0.012);
    });
    magnet.rotation.set(PI / 2 - 0.35, 0, 0); magnet.rotation.y = -0.25; magnet.position.set(0.27, -0.08, 0.3);
    const notes = [0, 1, 2].map((i) => part((k) => k.box(i % 2 ? 'blue' : 'white', 0.15, 0.03, 0.085, 0, 0, -0.0425, 0.03)));
    return { group: group(phone, magnet, ...notes), move: (t) => notes.forEach((n, i) => { const f = wave(t * 0.22 + i / 3); n.position.set(-0.1 + f * 0.36, -0.12 - 0.12 * sin(f * PI), 0.62 - f * 0.36 + 0.16 * sin(f * PI)); n.scale.setScalar(max(0.001, smooth(0, 0.18, f) * (1 - smooth(0.8, 1, f)))); n.rotation.y = 0.25 * sin(t + i); }) };
  },

  // A truck on the road, with its position above it.
  geotab() {
    const road = part((k) => { k.box('rubber', 0.96, 0.4, 0.012, 0, -0.06, 0, 0.004); });
    const dashes = [0, 1, 2, 3, 4].map(() => part((k) => k.box('white', 0.1, 0.014, 0.004, 0, -0.2, 0.012, 0.002)));
    const truck = part((k) => {
      k.box('white', 0.52, 0.24, 0.27, -0.14, 0, 0.1, 0.014).box('violet', 0.522, 0.243, 0.05, -0.14, 0, 0.15, 0.004).box('black', 0.78, 0.16, 0.035, 0, 0, 0.07);
      k.box('gold', 0.17, 0.23, 0.2, 0.24, 0, 0.09, 0.03).box('gold', 0.11, 0.2, 0.12, 0.345, 0, 0.09, 0.025).box('black', 0.1, 0.234, 0.075, 0.262, 0, 0.19, 0.012).box('black', 0.02, 0.19, 0.075, 0.319, 0, 0.195, 0.008);
      k.box('steel', 0.012, 0.13, 0.07, 0.402, 0, 0.11, 0.004).can('steel', 0.012, 0.2, 0.14, -0.1, 0.14);
      for (const y of [-0.075, 0.075]) k.box('glow', 0.008, 0.03, 0.022, 0.402, y * 1.12, 0.135, 0.004);
    }, 0, -0.06, 0);
    const wheels = [-0.33, -0.22, 0.17, 0.33].flatMap((x) => [-1, 1].map((s) => { const w = part((k) => { k.add('rubber', new THREE.CylinderGeometry(0.056, 0.056, 0.05, 28)); k.add('steel', new THREE.CylinderGeometry(0.03, 0.03, 0.054, 6)); }, x, s * 0.1, 0.066); truck.add(w); return w; }));
    const pin = part((k) => { k.turn('blue', [[0, 0], [0.03, 0.06], [0.075, 0.15], [0.085, 0.2], [0.07, 0.255], [0.035, 0.285], [0, 0.29]], 0, 0, 0).ball('white', 0.036, 0, -0.062, 0.2); }, -0.12, 0.02, 0.5);
    return { group: group(road, ...dashes, truck, pin), move: (t, on) => { dashes.forEach((d, i) => { const x = 0.46 - ((i + wave(t * 0.7)) / 5) * 0.92, l = Math.max(-0.46, x - 0.05), r = Math.min(0.46, x + 0.05); d.position.x = (l + r) / 2; d.scale.x = Math.max(0.001, (r - l) / 0.1); }); wheels.forEach((w) => { w.rotation.y = t * 7; }); truck.position.z = 0.003 * sin(t * 19); truck.position.x = 0.02 * sin(t * 0.8); pin.position.z = 0.47 + 0.035 * sin(t * 2.2) + on * 0.05; pin.rotation.z = 0; } };
  },

  // The crane that climbs onto the turbine.
  'liftwerx-vr'() {
    const still = part((k) => {
      k.can('white', 0.055, 0.86, 0, 0.1, 0, 0.032).can('gold', 0.09, 0.03, 0, 0.1, 0).box('white', 0.12, 0.3, 0.115, 0, 0.12, 0.85, 0.04).box('white', 0.14, 0.14, 0.02, -0.33, -0.16, 0, 0.004);
      // Crane on top, with its cable hanging down.
      const y = 0.17, foot = 0.965, tip: [number, number, number] = [-0.33, -0.12, 1.26];
      k.box('gold', 0.1, 0.1, 0.05, 0, y, foot, 0.01).can('gold', 0.035, 0.06, 0, y, foot + 0.04);
      const a = new THREE.Vector3(0, y, foot + 0.08), b = new THREE.Vector3(...tip), side = new THREE.Vector3(0.028, 0.032, 0);
      const bar = (p: THREE.Vector3, q: THREE.Vector3, r: number) => k.add('gold', new THREE.TubeGeometry(new THREE.LineCurve3(p, q), 1, r, 6));
      const at = (f: number, s: number, u: number) => a.clone().lerp(b, f).addScaledVector(side, s * (1 - f * 0.6)).add(new THREE.Vector3(0, 0, u * 0.05 * (1 - f * 0.6)));
      for (const [s, u] of [[-1, 0], [1, 0], [0, 1]]) bar(at(0, s, u), at(1, s, u), 0.0075);
      for (let i = 0; i < 9; i++) { bar(at(i / 9, -1, 0), at((i + 0.5) / 9, 0, 1), 0.005); bar(at((i + 0.5) / 9, 0, 1), at((i + 1) / 9, 1, 0), 0.005); bar(at(i / 9, 1, 0), at((i + 1) / 9, -1, 0), 0.005); }
    });
    const load = part((k) => { k.add('steel', new THREE.CylinderGeometry(0.004, 0.004, 0.9, 6).rotateX(PI / 2), 0, 0, 0.55).ring('gold', 0.022, 0.007, 0, 0, 0.09, PI / 2).box('blue', 0.13, 0.09, 0.07, 0, 0, 0, 0.012); }, -0.33, -0.12, 0.26);
    const rotor = part((k) => {
      k.ball('white', 0.05, 0, -0.01, 0, 1, 1.3, 1);
      for (let i = 0; i < 3; i++) { const s = new THREE.Shape(); s.moveTo(-0.018, 0.03); s.bezierCurveTo(-0.05, 0.12, -0.03, 0.2, -0.008, 0.47); s.lineTo(0.006, 0.47); s.bezierCurveTo(0.018, 0.3, 0.022, 0.12, 0.018, 0.03); k.add('white', new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 16 }).rotateY(0.28).rotateX(PI / 2).rotateY((i * PI * 2) / 3)); }
    }, 0, -0.06, 0.91);
    let turn = 0, last = 0;
    return { group: group(still, load, rotor), move: (t, on) => { turn += Math.min(0.1, max(0, t - last)) * (0.7 + on * 2.6); last = t; rotor.rotation.y = -turn; load.position.z = 0.26 + 0.16 * (0.5 - 0.5 * cos(t * 0.6)); load.scale.z = 1; } };
  },

  // The notification that went out to the whole company.
  cooperators() {
    const frame = part((k) => { k.box('black', 0.56, 0.2, 0.05, 0, 0.05, 0, 0.02).tube('gold', [[-0.25, 0.05, 0.04], [-0.25, 0.05, 0.5], [-0.2, 0.05, 0.68], [0, 0.05, 0.74], [0.2, 0.05, 0.68], [0.25, 0.05, 0.5], [0.25, 0.05, 0.04]], 0.02); });
    const bell = part((k) => { k.turn('gold', [[0, 0], [0.03, 0], [0.07, -0.02], [0.1, -0.07], [0.115, -0.16], [0.13, -0.25], [0.17, -0.32], [0.2, -0.345], [0.2, -0.36], [0.17, -0.355], [0.12, -0.26], [0.09, -0.12], [0, -0.05]]).ball('black', 0.04, 0, 0, -0.36).can('gold', 0.018, 0.05, 0, 0, -0.01); }, 0, 0.05, 0.71);
    const ripples = [0, 1, 2].map((i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.006, 8, 64), new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true })); m.position.set(0, 0.05, 0.36); m.userData.i = i; return m; });
    return { group: group(frame, bell, ...ripples), move: (t, on) => { const f = wave(t / 3.2) * 3.2; bell.rotation.y = sin(f * 9) * 0.32 * Math.exp(-f * 1.3) * (1 + on * 0.5); ripples.forEach((m, i) => { const q = min(1, max(0, (f - i * 0.28) / 1.5)); m.scale.setScalar(0.8 + q * 1.1); m.position.z = 0.36; (m.material as THREE.MeshBasicMaterial).opacity = sin(q * PI) * 0.85; m.visible = q > 0 && q < 1; }); } };
  },

  // Parcels going through a scanner.
  dematic() {
    const still = part((k) => {
      for (const y of [-0.17, 0.17]) { k.box('gold', 0.96, 0.035, 0.07, 0, y, 0.14, 0.01); for (const x of [-0.36, 0, 0.36]) k.box('steel', 0.035, 0.03, 0.15, x, y, 0, 0.006); }
      k.box('violet', 0.07, 0.06, 0.52, 0.08, 0.225, 0, 0.015).box('violet', 0.07, 0.06, 0.52, 0.08, -0.225, 0, 0.015).box('violet', 0.1, 0.51, 0.08, 0.08, 0, 0.48, 0.02).box('glow', 0.012, 0.26, 0.008, 0.08, 0, 0.474, 0.003);
    });
    const roller = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.31, 8), M.steel, 17), m = new THREE.Matrix4();
    roller.castShadow = roller.receiveShadow = true;
    const parcels = [['kraft', 0.17, 0.14], ['white', 0.13, 0.1], ['kraft', 0.15, 0.19], ['blue', 0.14, 0.12]].map(([mat, w, h]) => part((k) => { k.box(mat as Mat, w as number, 0.17, h as number, 0, 0, 0, 0.012).box('gold', 0.026, 0.172, (h as number) + 0.003, 0, 0, 0, 0.002); }, 0, 0, 0.21));
    const beam = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.27).rotateX(PI / 2).rotateZ(PI / 2), new THREE.MeshBasicMaterial({ color: 0x7fd8ff, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false })); beam.position.set(0.08, 0, 0.345);
    return { group: group(still, roller, beam, ...parcels), move: (t, on) => { for (let i = 0; i < 17; i++) roller.setMatrixAt(i, m.makeRotationY(t * 4).setPosition(-0.44 + i * 0.055, 0, 0.18)); roller.instanceMatrix.needsUpdate = true; let hit = 0; parcels.forEach((p, i) => { const f = wave(t * 0.11 + i / 4), x = -0.47 + f * 0.94; p.position.x = x; p.scale.setScalar(max(0.001, smooth(0, 0.07, f) * (1 - smooth(0.93, 1, f)))); hit = max(hit, 1 - smooth(0.05, 0.11, abs(x - 0.08))); }); (beam.material as THREE.MeshBasicMaterial).opacity = 0.1 + hit * 0.5 + on * 0.1; } };
  },

  // The bird, and the board that listens for it.
  chrysalis() {
    const boardGroup = part((k) => {
      k.box('green', 0.88, 0.6, 0.03, 0, 0, 0.03, 0.01);
      for (const x of [-0.4, 0.4]) for (const y of [-0.26, 0.26]) k.can('steel', 0.022, 0.066, x, y, 0);
      k.box('black', 0.2, 0.2, 0.035, -0.02, -0.02, 0.066, 0.006).box('black', 0.15, 0.11, 0.03, -0.03, -0.2, 0.062, 0.006).box('steel', 0.18, 0.15, 0.022, 0.3, 0.12, 0.06, 0.006).box('steel', 0.07, 0.07, 0.03, 0.12, -0.2, 0.06, 0.006).can('black', 0.018, 0.02, 0.12, -0.2, 0.088);
      for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { k.box('steel', 0.01, 0.03, 0.008, -0.1 + i * 0.02, -0.02 + s * 0.112, 0.062, 0.002); k.box('steel', 0.03, 0.01, 0.008, -0.02 + s * 0.112, -0.1 + i * 0.02, 0.062, 0.002); }
      for (let i = 0; i < 8; i++) k.box('gold', 0.014, 0.014, 0.1, -0.35 + i * 0.034, -0.26, 0.06, 0.003);
      for (let i = 0; i < 6; i++) k.box('kraft', 0.035, 0.02, 0.018, -0.36, -0.12 + i * 0.045, 0.06, 0.004);
      for (let i = 0; i < 5; i++) k.box('black', 0.05, 0.04, 0.022, 0.2 + (i % 3) * 0.08, -0.04 - (i > 2 ? 0.08 : 0), 0.06, 0.004);
      // Microphone.
      k.can('gold', 0.075, 0.1, -0.24, 0.12, 0.06).can('steel', 0.062, 0.012, -0.24, 0.12, 0.16);
    });
    const bird = part((k) => {
      k.ball('white', 0.1, 0, 0, 0, 1.25, 0.95, 0.95).ball('kraft', 0.101, -0.012, 0, 0.018, 1.22, 0.99, 0.9).ball('kraft', 0.066, 0.105, 0, 0.098).ball('white', 0.058, 0.118, 0, 0.084);
      for (const s of [-1, 1]) k.ball('black', 0.0105, 0.145, s * 0.044, 0.112).ball('rubber', 0.075, -0.045, s * 0.078, 0.02, 1.35, 0.32, 0.72);
      k.add('gold', new THREE.ConeGeometry(0.017, 0.05, 12).rotateZ(-PI / 2), 0.19, 0, 0.092).box('rubber', 0.15, 0.06, 0.014, -0.175, 0, 0.012, 0.006, 0, 0.18);
      for (const s of [-0.03, 0.03]) k.can('gold', 0.006, 0.08, 0.01, s, -0.155);
    }, -0.24, 0.12, 0.33);
    bird.rotation.z = -0.65; bird.scale.setScalar(1.35);
    const rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.007, 8, 32, PI * 0.6).rotateZ(-PI * 0.3).rotateX(PI / 2), new THREE.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true })); m.rotation.z = -0.65; return m; });
    return { group: group(boardGroup, bird, ...rings), move: (t, on) => { const f = wave(t / 2.8) * 2.8, sing = f < 1.4 ? abs(sin(f * 13)) : 0; bird.rotation.y = -0.1 * sing - 0.04 * sin(t * 1.3); bird.rotation.z = -0.65 + 0.16 * sin(t * 0.7); bird.position.z = 0.33 + 0.01 * sing + on * 0.0; rings.forEach((m, i) => { const q = wave((f - i * 0.22) / 0.9), live = f - i * 0.22 > 0 && f - i * 0.22 < 1.8; m.position.set(0.05 + q * 0.18, -0.09 - q * 0.14, 0.48); m.scale.setScalar(0.5 + q * 1.3); m.visible = live; (m.material as THREE.MeshBasicMaterial).opacity = sin(q * PI) * 0.9; }); } };
  },

  // Twenty-four layers, one on top of the other.
  tellme() {
    const base = part((k) => { k.box('black', 0.6, 0.6, 0.05, 0, 0, 0, 0.012); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) { k.box('gold', 0.03, 0.05, 0.014, -0.24 + i * 0.06, s * 0.31, 0, 0.003); k.box('gold', 0.05, 0.03, 0.014, s * 0.31, -0.24 + i * 0.06, 0, 0.003); } });
    const n = 19, slabs = new THREE.InstancedMesh(new RoundedBoxGeometry(0.46, 0.46, 0.024, 2, 0.006), std(0xffffff, 0.26, 0.6, { iridescence: 0.7, iridescenceIOR: 1.8 }), n), edges = new THREE.InstancedMesh(new THREE.BoxGeometry(0.435, 0.435, 0.013), new THREE.MeshBasicMaterial(), n), m = new THREE.Matrix4(), c = new THREE.Color();
    slabs.castShadow = slabs.receiveShadow = true;
    for (let i = 0; i < n; i++) slabs.setColorAt(i, c.set(0x3b2392).lerp(new THREE.Color(0x3aa6f0), i / n));
    const roof = part((k) => { k.box('black', 0.4, 0.4, 0.014, 0, 0, 0, 0.004); for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) k.box((x + y) % 3 ? 'blue' : 'gold', 0.07, 0.07, 0.016, -0.135 + x * 0.09, -0.135 + y * 0.09, 0.012, 0.004); });
    return { group: group(base, slabs, edges, roof), move: (t, on) => { roof.position.z = 0.064 + (n - 1) * (0.0335 + on * 0.004) + 0.012; const top = wave(t * 0.3) * 27 - 4; for (let i = 0; i < n; i++) { if (i === n - 1) edges.setMatrixAt(i, m.makeScale(0, 0, 0)); const z = 0.064 + i * 0.0335 + on * i * 0.004, near = Math.exp(-((i - top) ** 2) / 5); slabs.setMatrixAt(i, m.makeRotationZ(0).setPosition(0, 0, z)); if (i < n - 1) edges.setMatrixAt(i, m.setPosition(0, 0, z + 0.0165)); edges.setColorAt(i, c.setRGB(0.5, 0.26, 0.07).lerp(new THREE.Color(2.4, 1.9, 1.1), near)); } slabs.instanceMatrix.needsUpdate = edges.instanceMatrix.needsUpdate = true; edges.instanceColor!.needsUpdate = true; } };
  },

  // The grid of multipliers, with numbers crossing it on the diagonal.
  bert() {
    const n = 10, base = part((k) => { k.box('black', 0.8, 0.66, 0.05, 0, 0, 0, 0.012).box('gold', 0.82, 0.68, 0.012, 0, 0, 0.012, 0.005); });
    const pins = new THREE.InstancedMesh(new RoundedBoxGeometry(0.062, 0.05, 0.3, 2, 0.008), std(0xffffff, 0.22, 0.7, { iridescence: 0.8, iridescenceIOR: 1.9 }), n * n), m = new THREE.Matrix4(), c = new THREE.Color(), low = new THREE.Color(0x4024a8), high = new THREE.Color(0x7fe6ff);
    pins.castShadow = pins.receiveShadow = true;
    return { group: group(base, pins), move: (t, on) => { for (let i = 0; i < n * n; i++) { const x = i % n, y = Math.floor(i / n), d = x + (n - 1 - y), f = wave(t * 0.28 - d / 26), h = Math.exp(-((f - 0.3) ** 2) / 0.012); pins.setMatrixAt(i, m.makeTranslation(-0.337 + x * 0.075, -0.27 + y * 0.06, 0.02 + h * (0.2 + on * 0.08))); pins.setColorAt(i, c.copy(low).lerp(high, h)); } pins.instanceMatrix.needsUpdate = true; pins.instanceColor!.needsUpdate = true; } };
  },

  // A clock whose rim shows whose turn it is.
  kernel() {
    const face = paint(512, 512, (c) => {
      c.fillStyle = '#f4efe6'; c.fillRect(0, 0, 512, 512); c.translate(256, 256);
      const turns: [number, number, string][] = [[0, 2, '#eeb14d'], [2, 5, '#2f8cf0'], [5, 7, '#eeb14d'], [7, 10, '#5a2bd6'], [10, 12, '#eeb14d'], [12, 15, '#2f8cf0'], [15, 17, '#eeb14d'], [17, 20, '#5a2bd6']];
      for (const [a, b, col] of turns) { c.beginPath(); c.strokeStyle = col; c.lineWidth = 44; c.arc(0, 0, 214, (a / 20) * PI * 2 - PI / 2 + 0.03, (b / 20) * PI * 2 - PI / 2 - 0.03); c.stroke(); }
      for (let i = 0; i < 60; i++) { c.save(); c.rotate((i / 60) * PI * 2); c.fillStyle = '#25104a'; c.fillRect(-(i % 5 ? 2 : 5), -180, i % 5 ? 4 : 10, i % 5 ? 14 : 28); c.restore(); }
      c.setTransform(1, 0, 0, 1, 0, 0);
    });
    const dial = part((k) => {
      k.add('gold', new THREE.CylinderGeometry(0.34, 0.34, 0.11, 72), 0, 0.03, 0).add('gold', new THREE.TorusGeometry(0.33, 0.026, 16, 80).rotateX(PI / 2), 0, -0.03, 0);
      k.can('gold', 0.04, 0.07, 0, 0.03, 0.34).can('gold', 0.06, 0.05, 0, 0.03, 0.405);
      for (const s of [-1, 1]) k.box('gold', 0.05, 0.05, 0.08, s * 0.26, 0.03, 0.26, 0.012, 0, s * 0.75);
    }, 0, 0.02, 0.4);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(0.315, 72).rotateX(PI / 2), new THREE.MeshStandardMaterial({ map: face.t, roughness: 0.5 })); disc.position.y = -0.0275; disc.receiveShadow = true;
    const hand = (mat: Mat, w: number, l: number, y: number) => part((k) => k.box(mat, w, 0.01, l, 0, y, -0.05, 0.004));
    const a = hand('black', 0.024, 0.25, -0.036), b = hand('violet', 0.016, 0.3, -0.05), cap = part((k) => k.add('gold', new THREE.CylinderGeometry(0.026, 0.026, 0.05, 24), 0, -0.045, 0));
    dial.add(disc, a, b, cap); dial.rotation.x = -0.24;
    const foot = part((k) => { k.box('black', 0.42, 0.24, 0.05, 0, 0.03, 0, 0.02).box('black', 0.1, 0.08, 0.1, 0, 0.05, 0.03, 0.02); });
    return { group: group(dial, foot), move: (t) => { const s = Math.floor(t * 2) + smooth(0, 0.35, wave(t * 2)); b.rotation.y = (s / 20) * PI * 2; a.rotation.y = (t / 60) * PI * 2 + 4; } };
  },

  // The course site.
  clearcourse() {
    const t = new THREE.TextureLoader().load(screenshot.src, () => dispatchEvent(new Event('chip:draw'))); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const base = part((k) => { k.box('steel', 0.78, 0.5, 0.034, 0, -0.1, 0, 0.012).box('black', 0.68, 0.24, 0.006, 0, -0.03, 0.031, 0.002).box('white', 0.2, 0.12, 0.004, 0, -0.245, 0.032, 0.002); for (let y = 0; y < 5; y++) for (let x = 0; x < 13; x++) k.box('white', 0.042, 0.036, 0.008, -0.3 + x * 0.05, -0.12 + y * 0.045, 0.034, 0.003); });
    const lid = part((k) => k.box('steel', 0.78, 0.022, 0.5, 0, 0, 0, 0.01).box('black', 0.765, 0.006, 0.485, 0, -0.012, 0.0075, 0.003), 0, 0.15, 0.03);
    const glass = screen(t, 0.73, 0.404); glass.rotation.x = PI / 2; glass.position.set(0, -0.0165, 0.262); lid.add(glass); lid.rotation.x = -0.3;
    const cards = [0, 1].map((i) => part((k) => { k.box(i ? 'violet' : 'gold', 0.2, 0.018, 0.13, 0, 0, -0.065, 0.012); for (let q = 0; q < 3; q++) k.box('white', 0.13 - q * 0.03, 0.004, 0.012, -0.015 * q, -0.011, 0.025 - q * 0.032, 0.001); }));
    return { group: group(base, lid, ...cards), move: (s, on) => cards.forEach((c, i) => { c.position.set(i ? 0.33 : -0.35, -0.02 - i * 0.05, 0.5 + i * 0.12 + 0.03 * sin(s * 1.6 + i * 2) + on * 0.05); c.rotation.set(-0.2, 0, 0.12 * sin(s + i)); }) };
  },

  // Targets that drop when they're hit.
  'sw1ft-shot'() {
    const rings: Mat[] = ['white', 'violet', 'white', 'gold'];
    const targets = ([[-0.27, 0.12, 0.44, 0.17], [0.27, 0.16, 0.54, 0.15], [0.02, -0.14, 0.3, 0.18]] as const).map(([x, y, h, r]) => { const g = part((k) => { k.box('steel', 0.022, 0.022, h - r * 0.7, 0, 0.02, 0, 0.004); rings.forEach((m, i) => k.add(m, new THREE.CylinderGeometry(r * (1 - i * 0.25), r * (1 - i * 0.25), 0.024, 56), 0, -i * 0.004, h)); }, x, y, 0.045); return g; });
    const base = part((k) => ([[-0.27, 0.12], [0.27, 0.16], [0.02, -0.14]] as const).forEach(([x, y]) => k.box('black', 0.16, 0.1, 0.06, x, y + 0.02, 0, 0.012)));
    return { group: group(base, ...targets), move: (t, on) => targets.forEach((g, i) => { const speed = 0.3 + on * 0.25, f = wave(t * speed - i * 0.27); g.rotation.x = -PI * 0.47 * (smooth(0.72, 0.755, f) - smooth(0.92, 0.99, f)) - 0.1; g.rotation.y = 0.04 * sin(f * 60) * (1 - smooth(0, 0.12, f)); }) };
  },

  // A tray of seven more chips.
  more() {
    const tray = part((k) => { k.box('black', 0.94, 0.6, 0.05, 0, 0, 0, 0.014); for (let i = 0; i < 5; i++) k.box('black', 0.018, 0.58, 0.05, -0.46 + i * 0.23, 0, 0.04, 0.005); for (let i = 0; i < 3; i++) k.box('black', 0.93, 0.018, 0.05, 0, -0.285 + i * 0.285, 0.04, 0.005); });
    const kinds: ((k: Kit) => void)[] = [
      (k) => { k.box('green', 0.16, 0.16, 0.02, 0, 0, 0).box('steel', 0.1, 0.1, 0.03, 0, 0, 0.018, 0.01); },
      (k) => { k.box('white', 0.15, 0.15, 0.035).box('gold', 0.09, 0.09, 0.012, 0, 0, 0.032, 0.003); },
      (k) => { k.box('black', 0.13, 0.13, 0.04, 0, 0, 0.005); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box('steel', 0.012, 0.03, 0.01, -0.044 + i * 0.022, s * 0.076, 0, 0.002).box('steel', 0.03, 0.012, 0.01, s * 0.076, -0.044 + i * 0.022, 0, 0.002); },
      (k) => { k.box('violet', 0.15, 0.15, 0.03).box('blue', 0.06, 0.06, 0.014, -0.032, 0.03, 0.028, 0.003).box('gold', 0.05, 0.1, 0.014, 0.036, -0.01, 0.028, 0.003); },
      (k) => { k.box('steel', 0.15, 0.15, 0.02); for (let i = 0; i < 6; i++) k.box('steel', 0.012, 0.14, 0.07, -0.06 + i * 0.024, 0, 0.015, 0.002); },
      (k) => { k.box('black', 0.09, 0.16, 0.045, 0, 0, 0.01); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) k.box('gold', 0.03, 0.014, 0.012, s * 0.056, -0.056 + i * 0.028, 0, 0.002); },
      (k) => { k.box('blue', 0.15, 0.15, 0.02).can('gold', 0.05, 0.04, 0, 0, 0.018); },
    ];
    const chips = kinds.map((f, i) => part(f, -0.345 + (i % 4) * 0.23, i < 4 ? 0.1425 : -0.1425, 0.05));
    return { group: group(tray, ...chips), move: (t, on) => chips.forEach((c, i) => { const f = wave(t * 0.16 - i / 8), up = sin(min(1, f / 0.3) * PI) * (f < 0.3 ? 1 : 0); c.position.z = 0.052 + up * 0.26 + on * 0.05; c.rotation.z = smooth(0, 0.3, f) * PI * 2; c.rotation.x = -0.5 * up; }) };
  },

  // Last year of the degree.
  waterloo() {
    const books = part((k) => { const book = (m: Mat, w: number, d: number, h: number, z: number, r: number) => { k.box(m, w, d, 0.018, 0, 0, z, 0.006, 0, 0, r).box(m, w, d, 0.018, 0, 0, z + h - 0.018, 0.006, 0, 0, r).box('white', w - 0.04, d - 0.03, h - 0.03, 0, 0, z + 0.015, 0.004, 0, 0, r); }; book('gold', 0.66, 0.46, 0.1, 0, 0.06); book('violet', 0.6, 0.42, 0.085, 0.1, -0.09); book('blue', 0.54, 0.38, 0.075, 0.185, 0.05); });
    const cap = part((k) => { k.turn('black', [[0.17, 0], [0.175, 0.02], [0.17, 0.12], [0, 0.13]]).box('black', 0.5, 0.5, 0.022, 0, 0, 0.125, 0.006, 0, 0, PI / 4 + 0.16).can('gold', 0.02, 0.014, 0, 0, 0.147); }, 0, 0, 0.262);
    const tassel = part((k) => { k.tube('gold', [[0, 0, 0.158], [0.12, -0.09, 0.16], [0.24, -0.17, 0.155], [0.262, -0.185, 0.12], [0.264, -0.186, 0.02]], 0.007).can('gold', 0.013, 0.03, 0.264, -0.186, 0).can('gold', 0.026, 0.09, 0.264, -0.186, -0.09, 0.012, 14); });
    cap.add(tassel);
    return { group: group(books, cap), move: (t, on) => { const f = wave(t / 4.5) * 4.5, up = f < 1.3 ? sin((f / 1.3) * PI) : 0; cap.position.z = 0.262 + up * (0.12 + on * 0.16); cap.rotation.y = up * 0.16; cap.rotation.x = -up * 0.18; tassel.rotation.z = 0.06 * sin(t * 1.7); } };
  },

  awards() {
    const cup = part((k) => {
      k.box('black', 0.34, 0.34, 0.12, 0, 0, 0, 0.016).box('gold', 0.24, 0.01, 0.06, 0, -0.171, 0.03, 0.003).can('black', 0.13, 0.05, 0, 0, 0.12);
      k.turn('gold', [[0, 0.17], [0.12, 0.17], [0.12, 0.185], [0.05, 0.21], [0.025, 0.25], [0.022, 0.31], [0.045, 0.335], [0.045, 0.35], [0.022, 0.365], [0.05, 0.4], [0.13, 0.46], [0.185, 0.56], [0.2, 0.7], [0.21, 0.76], [0.22, 0.765], [0.215, 0.775], [0.195, 0.77], [0.18, 0.62], [0.12, 0.49], [0, 0.45]], 0, 0, 0, 72);
      for (const s of [-1, 1]) k.tube('gold', [[s * 0.18, 0, 0.7], [s * 0.27, 0, 0.73], [s * 0.32, 0, 0.66], [s * 0.29, 0, 0.55], [s * 0.2, 0, 0.5], [s * 0.13, 0, 0.47]], 0.016);
    });
    const star = part((k) => { const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.045 : 0.105, a = (i / 10) * PI * 2 + PI / 2; if (i) s.lineTo(cos(a) * r, sin(a) * r); else s.moveTo(cos(a) * r, sin(a) * r); } s.closePath(); k.add('violet', new THREE.ExtrudeGeometry(s, { depth: 0.028, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }).translate(0, 0, -0.014).rotateX(PI / 2)); }, 0, 0, 0.95);
    return { group: group(cup, star), move: (t, on) => { star.rotation.z = (0.55 + 0.3 * on) * sin(t * 1.1); star.position.z = 1.01 + 0.025 * sin(t * 1.8); } };
  },

  tennis() {
    const court = part((k) => { k.box('court', 0.92, 0.7, 0.014, 0, 0, 0, 0.004); for (const [w, d, x, y] of [[0.8, 0.012, 0, 0.29], [0.8, 0.012, 0, -0.29], [0.012, 0.59, -0.4, 0], [0.012, 0.59, 0.4, 0], [0.4, 0.01, 0.2, 0]] as const) k.box('white', w, d, 0.004, x, y, 0.012, 0.001); });
    const racket = part((k) => {
      k.add('violet', new THREE.TorusGeometry(0.2, 0.017, 12, 64).scale(1, 1.24, 1), 0, 0.42, 0).tube('violet', [[-0.13, 0.24, 0], [-0.05, 0.12, 0], [0, 0.05, 0]], 0.014).tube('violet', [[0.13, 0.24, 0], [0.05, 0.12, 0], [0, 0.05, 0]], 0.014).add('white', new THREE.CylinderGeometry(0.023, 0.026, 0.27, 8), 0, -0.08, 0).add('gold', new THREE.CylinderGeometry(0.03, 0.03, 0.02, 8), 0, -0.22, 0);
      for (let i = -5; i <= 5; i++) { const x = i * 0.034, h = 0.248 * Math.sqrt(1 - (x / 0.2) ** 2); k.box('white', 0.004, h * 2, 0.004, x, 0.42, -0.002, 0.001); const y = i * 0.042, w = 0.2 * Math.sqrt(1 - (y / 0.248) ** 2); k.box('white', w * 2, 0.004, 0.004, 0, 0.42 + y, 0.002, 0.001); }
    }, -0.12, 0.02, 0.24);
    racket.rotation.set(1.12, 0.12, 0.16);
    const ball = part((k) => k.ball('ball', 0.075).tube('white', Array.from({ length: 24 }, (_, i): [number, number, number] => { const a = (i / 24) * PI * 2, r = 0.0755, u = 0.44 * sin(2 * a) * 1.2, v = new THREE.Vector3(cos(a) * cos(u), sin(a) * cos(u), sin(u)).multiplyScalar(r); return [v.x, v.y, v.z]; }), 0.005, true));
    return { group: group(court, racket, ball), move: (t, on) => { const f = wave(t * (0.9 + on * 0)), h = 4 * f * (1 - f); ball.position.set(0.26, -0.12, 0.09 + h * (0.42 + on * 0.2)); const s = 1 - 0.16 * Math.exp(-((min(f, 1 - f)) ** 2) / 0.0012); ball.scale.set(2 - s, 2 - s, s); ball.children.forEach((c) => { c.rotation.x = t * 3; }); } };
  },

  // Power electronics: a wound coil and the capacitors that go with it.
  waturbine() {
    const still = part((k) => {
      k.box('green', 0.9, 0.66, 0.03, 0, 0, 0, 0.008);
      const cx = -0.18, cy = 0.02, R = 0.17;
      k.add('black', new THREE.TorusGeometry(R, 0.075, 20, 64), cx, cy, 0.13);
      for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2; k.add('copper', new THREE.TorusGeometry(0.086, 0.0155, 8, 24).rotateX(PI / 2).translate(R, 0, 0).rotateZ(a), cx, cy, 0.13); }
      for (const [x, y, h] of [[0.2, 0.2, 0.4], [0.36, 0.2, 0.4], [0.2, 0.03, 0.3]] as const) k.can('blue', 0.066, h, x, y, 0.03).can('steel', 0.06, 0.006, x, y, 0.03 + h).box('white', 0.03, 0.006, h * 0.8, x + 0.02, y - 0.0655, 0.03 + h * 0.08, 0.002);
      for (let i = 0; i < 6; i++) k.box('steel', 0.014, 0.16, 0.18, 0.31 + i * 0.024, -0.02, 0.03, 0.002);
      for (let i = 0; i < 4; i++) k.box('gold', 0.06, 0.1, 0.09, 0.1 + i * 0.08, -0.26, 0.03, 0.01).can('steel', 0.02, 0.012, 0.1 + i * 0.08, -0.25, 0.115, 0.02, 6);
    });
    const sparks = Array.from({ length: 6 }, () => new THREE.Mesh(new THREE.SphereGeometry(0.019, 12, 8), M.glow));
    return { group: group(still, ...sparks), move: (t, on) => sparks.forEach((s, i) => { const a = -(t * (0.9 + on) + i / 6) * PI * 2 * 0.5 - i; s.position.set(-0.18 + cos(a) * 0.17, 0.02 + sin(a) * 0.17, 0.245); }) };
  },
};

/** The tile a model stands on: white ceramic with gold half-round contacts, soldered to the board. */
export function makeTile() {
  const w = 0.5, d = DEPTH / 2, c = 0.07, s = new THREE.Shape(), notch = 0.026, n = 5;
  s.moveTo(-w + c, -d); s.lineTo(w - c, -d); s.lineTo(w, -d + c);
  const step = (DEPTH - 0.26) / (n - 1), ys = Array.from({ length: n }, (_, i) => -d + 0.13 + i * step);
  for (const y of ys) { s.lineTo(w, y - notch); s.absarc(w, y, notch, -PI / 2, PI / 2, true); }
  s.lineTo(w, d - c); s.lineTo(w - c, d); s.lineTo(-w + c, d); s.lineTo(-w, d - c);
  for (const y of [...ys].reverse()) { s.lineTo(-w, y + notch); s.absarc(-w, y, notch, PI / 2, -PI / 2, true); }
  s.lineTo(-w, -d + c);
  const k = new Kit();
  k.add('white', new THREE.ExtrudeGeometry(s, { depth: THICK - 0.008, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 10 }), 0, 0, 0.004);
  for (const y of ys) for (const x of [-1, 1]) k.box('gold', 0.085, 0.062, 0.006, x * (w + 0.012), y, 0, 0.002).add('gold', new THREE.RingGeometry(notch, notch + 0.018, 18, 1, x > 0 ? PI / 2 : -PI / 2, PI), x * w, y, THICK + 0.001);
  return k.build();
}
