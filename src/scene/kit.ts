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
}
export interface Piece {
  group: THREE.Group;
  update?(m: Moment): void;
  /** Where the ball waits, in the piece's own space. */
  ball?: THREE.Vector3;
}
export interface Assets { [name: string]: string }

export const solid = (color: THREE.ColorRepresentation, more: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.72, ...more });

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material | THREE.Material[]) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  return m;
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
  done() { this.instanceMatrix.needsUpdate = true; }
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
