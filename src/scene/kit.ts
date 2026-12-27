// Small helpers shared by every scene.
import * as THREE from 'three';
import type { Lettering } from '../lib/lettering';

export const INK = '#1a1023';
export const clamp = (n: number, a = 0, b = 1) => Math.min(b, Math.max(a, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => t * t * (3 - 2 * t);
/** Progress of t between a and b, eased. */
export const during = (t: number, a: number, b: number) => ease(clamp((t - a) / (b - a)));
/** A repeatable random number for item i. */
export const noise = (i: number, seed = 1) => {
  const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export interface Moment {
  /** Seconds since the scene started. */
  time: number;
  /** 0 when the visitor arrives at this stop, 1 when they leave. */
  p: number;
  dt: number;
  /** True while the view is resting at this stop. */
  here: boolean;
  /** Where the tennis ball is, in the piece's own space. */
  spot: THREE.Vector3;
  /** How many times the ball has been hit since the visitor arrived. */
  hits: number;
}
export interface Status { text: string; href?: string; label?: string }

/** A small yellow button pinned to something in the scene. Yellow always means it can be played with. */
export interface Tag {
  /** One or two words. An empty label hides the tag. */
  label: string | (() => string);
  /** A fuller name for screen readers, when the label only makes sense beside the thing it's on. */
  name?: string;
  /** What it's pinned to, and how far above that it floats. */
  on: THREE.Object3D | (() => THREE.Object3D);
  up?: number;
  press(): void;
}

/** Everything that stands on one court, and what a visitor can do with it. */
export interface Piece {
  group: THREE.Group;
  update?(m: Moment): void;
  /** Where the ball waits, in the piece's own space. Leave it out and visitors can hit the ball around. */
  ball?: THREE.Vector3;
  /** True puts a tag on the ball too. `yard` keeps it from landing outside [left, right, back, front]. */
  serve?: boolean;
  yard?: [number, number, number, number];
  /** Things that can be clicked, and what happens then. */
  targets?: THREE.Object3D[];
  /** False while a target has nothing to do, so the pointer doesn't suggest it does. */
  can?(target: THREE.Object3D): boolean;
  tap?(target: THREE.Object3D, hit: THREE.Intersection): void;
  hover?(target: THREE.Object3D | null, hit?: THREE.Intersection): void;
  /** Tags do the same things as clicking, and can be reached from the keyboard. */
  tags?: Tag[];
  /** The scoreboard in the corner. Nothing shows while it's empty. */
  status?(): string | Status;
  /** True during a game that needs the pointer, with aim() and nudge() to steer. */
  busy?(): boolean;
  aim?(ray: THREE.Ray, origin: THREE.Vector3): void;
  /** Which way an arrow key is held: -1, 0 or 1. */
  nudge?(way: number): void;
  /** Ends the game early. */
  stop?(): void;
  /** Moves the visitor somewhere: a stop on this page or another page. Set by run.ts. */
  go?(to: string): void;
  /** Called when the window changes between wide and tall. */
  arrange?(tall: boolean): void;
  /** Called once every other piece on the page is built. */
  gather?(others: { id: string; name: string; surface: string; group: THREE.Group }[]): void;
}
export interface Assets { [name: string]: string }

export const solid = (color: THREE.ColorRepresentation, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...more });

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** An invisible point to pin a tag to. */
export function peg(parent: THREE.Object3D, x: number, y: number, z: number) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}
/** A box standing on the ground. */
export function box(w: number, h: number, d: number, material: THREE.Material) {
  const m = mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), material);
  return m;
}

/** Many copies of one shape, each with its own place, size and colour. */
export class Crowd extends THREE.InstancedMesh {
  private spot = new THREE.Object3D();
  constructor(geometry: THREE.BufferGeometry, material: THREE.Material, count: number) {
    super(geometry, material, count);
    this.castShadow = this.receiveShadow = true;
    this.frustumCulled = false;
  }
  put(i: number, x: number, y: number, z: number, sx = 1, sy = sx, sz = sx, turn = 0) {
    this.spot.position.set(x, y, z);
    this.spot.scale.set(sx || 1e-4, sy || 1e-4, sz || 1e-4);
    this.spot.rotation.y = turn;
    this.spot.updateMatrix();
    this.setMatrixAt(i, this.spot.matrix);
  }
  done() { this.instanceMatrix.needsUpdate = true; this.boundingSphere = null; }
  tint(i: number, c: THREE.Color) { this.setColorAt(i, c); this.instanceColor!.needsUpdate = true; }
  clone(recursive?: boolean) { return new Crowd(this.geometry, this.material as THREE.Material, this.count).copy(this, recursive) as this; }
}

// Paint lies flat on the ground. It is drawn before anything else, in the order given.
export const paintMaterial = (color: THREE.ColorRepresentation) =>
  new THREE.MeshBasicMaterial({ color, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
export function paint(geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation | THREE.Material, order: number) {
  const m = new THREE.Mesh(geometry, color instanceof THREE.Material ? color : paintMaterial(color));
  m.renderOrder = order - 100;
  return m;
}
export const flat = (w: number, d: number, x = 0, z = 0) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, 0, z);

/** Outlines from src/lib/lettering.ts as a flat shape. One em is one unit, and the baseline is at z = 0. */
export function letterGeometry({ d }: Lettering) {
  const path = new THREE.ShapePath();
  const n = (s: string) => (s.match(/-?\d*\.?\d+/g) ?? []).map((v) => Number(v) / 100);
  for (const [, code, rest] of d.matchAll(/([MLQCZ])([^MLQCZ]*)/g)) {
    const v = n(rest);
    if (code === 'M') path.moveTo(v[0], -v[1]);
    else if (code === 'L') path.lineTo(v[0], -v[1]);
    else if (code === 'Q') path.quadraticCurveTo(v[0], -v[1], v[2], -v[3]);
    else if (code === 'C') path.bezierCurveTo(v[0], -v[1], v[2], -v[3], v[4], -v[5]);
  }
  return new THREE.ShapeGeometry(path.toShapes(), 8).rotateX(-Math.PI / 2);
}

const loader = new THREE.TextureLoader();
export function picture(url: string, onLoad?: () => void) {
  const t = loader.load(url, onLoad);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A photo cut-out that stands up and throws a shadow in its own shape. */
export function cutout(url: string, width: number, height: number) {
  const map = picture(url);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height).translate(0, height / 2, 0),
    new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, alphaTest: 0.02 }),
  );
  m.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5, side: THREE.DoubleSide });
  m.castShadow = true;
  m.renderOrder = 5;
  return m;
}

export function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0);
  s.lineTo(w / 2, h / 2 - r); s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2);
  s.lineTo(-w / 2 + r, h / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI);
  s.lineTo(-w / 2, -h / 2 + r); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5);
  return s;
}

/** A shape with thickness, lying flat with its face up. */
export const slab = (shape: THREE.Shape, depth: number, bevel = 0.04) =>
  new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14 }).rotateX(-Math.PI / 2);

/** Words standing up on a face that looks towards the viewer, centred on x = 0. */
export function sign(l: Lettering, size: number, material: THREE.Material, widest = Infinity) {
  const s = Math.min(size, (widest / l.width) * 100);
  const m = new THREE.Mesh(letterGeometry(l).rotateX(Math.PI / 2).scale(s, s, 1).translate((-l.width / 200) * s, 0, 0), material);
  m.userData.size = s;
  return m;
}
/** Moves a value towards a goal at a steady pace that doesn't depend on the frame rate. */
export const chase = (from: number, to: number, speed: number, dt: number) => from + (to - from) * (1 - Math.exp(-speed * dt));

/** A copy that shares its shapes and colours with the original. */
export function copyOf(group: THREE.Group) {
  const c = group.clone(true), a: THREE.Object3D[] = [], b: THREE.Object3D[] = [];
  group.traverse((o) => a.push(o));
  c.traverse((o) => b.push(o));
  a.forEach((o, i) => { if (o.customDepthMaterial) b[i].customDepthMaterial = o.customDepthMaterial; });
  return c;
}
