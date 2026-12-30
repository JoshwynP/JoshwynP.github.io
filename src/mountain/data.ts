import * as THREE from 'three';

/** Loads what scripts/mountain writes to public/mountain. The formats are described in scripts/mountain/README.md. */
export interface WorldInfo {
  lo: number; hi: number; L: number; step: number; ns: number; lat: [number, number, number];
  path: [number, number][]; sun: [number, number, number]; trees: number;
  mesh: Record<'N' | 'M' | 'O', { v: number; t: number; h: number; lo: number; hi: number }>;
}
export const CENTRE_X = 2600;

async function unzip(url: string) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  const b = new Uint8Array(await r.arrayBuffer());
  // Some servers unpack .gz on the way.
  if (b[0] !== 0x1f || b[1] !== 0x8b) return b;
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}

export async function loadMesh(base: string, name: 'N' | 'M' | 'O', info: WorldInfo['mesh']['N']) {
  const raw = await unzip(`${base}${name}.bin`), { v, t } = info, n = v * 3, m = t * 3;
  const wide = (from: number, len: number, i: number) => raw[from + i] | (raw[from + len + i] << 8) | (raw[from + 2 * len + i] << 16);
  const position = new Uint16Array(v * 4), index = new Uint32Array(m);
  for (let k = 0; k < 3; k++) {
    let a = 0;
    for (let i = 0; i < v; i++) {
      const q = wide(0, n, k * v + i);
      a += (q >>> 1) ^ -(q & 1);
      position[i * 4 + [0, 2, 1][k]] = a; // stored as east, south, up
    }
  }
  let high = -1;
  for (let i = 0; i < m; i++) {
    const at = high + 1 - wide(n * 3, m, i);
    index[i] = at;
    if (at > high) high = at;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(position, 4));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  return g;
}

/** A grey picture as a one-channel texture. */
export async function loadGrey(url: string, renderer: THREE.WebGLRenderer) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} ${r.status}`);
  const bitmap = await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const t = new THREE.Texture(bitmap as unknown as HTMLImageElement);
  t.format = THREE.RedFormat;
  t.flipY = false;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  t.onUpdate = () => bitmap.close();
  renderer.initTexture(t);
  return t;
}

export async function loadTrees(base: string, count: number) {
  const raw = await unzip(`${base}trees.bin`), place = new Uint16Array(count * 4), kind = new Uint8Array(count * 4);
  for (let k = 0; k < 3; k++) for (let i = 0; i < count; i++) place[i * 4 + k] = raw[k * 2 * count + i] | (raw[(k * 2 + 1) * count + i] << 8);
  for (let k = 0; k < 3; k++) for (let i = 0; i < count; i++) kind[i * 4 + k] = raw[(6 + k) * count + i];
  return { place, kind };
}

/** The run: where it goes, and the height of the ground on either side of it. */
export class Course {
  private h: Float32Array;
  readonly length: number;
  constructor(private info: WorldInfo, raw: Uint8Array) {
    const { ns, lat, lo, hi } = info, w = lat[2], n = ns * w;
    this.length = info.L;
    this.h = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const d = ((raw[i] | (raw[n + i] << 8)) << 16) >> 16;
      this.h[i] = d + (i >= w ? this.h[i - w] : 0);
    }
    for (let i = 0; i < n; i++) this.h[i] = lo + ((this.h[i] & 0xffff) / 65535) * (hi - lo);
  }
  static async load(base: string, info: WorldInfo) { return new Course(info, await unzip(`${base}strip.bin`)); }
  /** Point on the centre line, and the direction of travel. */
  at(s: number) {
    const p = this.info.path, n = p.length - 1, u = THREE.MathUtils.clamp((s / this.length) * n, 0, n - 1e-6), i = Math.floor(u), f = u - i;
    const a = p[Math.max(i - 1, 0)], b = p[i], c = p[i + 1], d = p[Math.min(i + 2, n)];
    const q = (k: 0 | 1) => 0.5 * (2 * b[k] + (c[k] - a[k]) * f + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f * f + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f ** 3);
    const g = (k: 0 | 1) => c[k] - a[k] + 2 * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * f + 3 * (3 * b[k] - a[k] - 3 * c[k] + d[k]) * f * f;
    const dx = g(0), dz = g(1), l = Math.hypot(dx, dz) || 1;
    return { x: q(0), z: q(1), dx: dx / l, dz: dz / l };
  }
  /** Ground height, `side` metres to the right of the centre line. */
  ground(s: number, side = 0) {
    const { step, ns, lat } = this.info, w = lat[2];
    const u = THREE.MathUtils.clamp(s / step, 0, ns - 1.001), v = THREE.MathUtils.clamp((side - lat[0]) / lat[1], 0, w - 1.001);
    const i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, h = this.h;
    return (h[i * w + j] * (1 - b) + h[i * w + j + 1] * b) * (1 - a) + (h[(i + 1) * w + j] * (1 - b) + h[(i + 1) * w + j + 1] * b) * a;
  }
  point(s: number, side = 0, up = 0, out = new THREE.Vector3()) {
    const c = this.at(s);
    return out.set(c.x - c.dz * side, this.ground(s, side) + up, c.z + c.dx * side);
  }
  /** Ground height under any point near the run. `near` is roughly how far along it is. */
  under(x: number, z: number, near: number) {
    let best = near, d = Infinity;
    for (let k = -200; k <= 200; k += 10) {
      const s = near + k;
      if (s < 0 || s > this.length) continue;
      const c = this.at(s), e = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (e < d) { d = e; best = s; }
    }
    const c = this.at(best), along = (x - c.x) * c.dx + (z - c.z) * c.dz;
    return this.ground(best + along, -(x - c.x) * c.dz + (z - c.z) * c.dx);
  }
}
