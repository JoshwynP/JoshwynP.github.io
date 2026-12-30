import * as THREE from 'three';
import { shared } from './die';
import { blocks, DIE, pads, type Side } from './floorplan';
import { Z } from './package';

export type Point = [number, number];
/** The part of the page a trace runs to: a line under a label, from its inner end to its outer end. */
export interface Target { block: number; side: Side; from: Point; to: Point }
export interface Layout { chip: { x: number; y: number; size: number }; targets: Target[]; width: number; height: number; wide: boolean }

/** Out from the chip, across at 45 degrees, then straight to the label. */
function sideways(a: Point, b: Point): Point[] {
  const dir = Math.sign(b[0] - a[0]), room = Math.abs(b[0] - a[0]), dy = b[1] - a[1], lead = room * 0.2, run = Math.min(Math.abs(dy), room - lead - 4);
  return [a, [a[0] + dir * lead, a[1]], [a[0] + dir * (lead + run), b[1]], b];
}
/** Down (or up) to its own lane, along it, then down to the label. */
function lengthways(a: Point, b: Point, lane: number): Point[] {
  const dy = Math.sign(b[1] - a[1]), dx = Math.sign(b[0] - a[0]) || 1, c = Math.min(7, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - lane) / 2);
  return [a, [a[0], lane - dy * c], [a[0] + dx * c, lane], [b[0] - dx * c, lane], [b[0], lane + dy * c], b];
}
/** The first part of a path. */
function cut(path: Point[], length: number): Point[] {
  const out: Point[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1], [x1, y1] = path[i], d = Math.hypot(x1 - x0, y1 - y0);
    if (d >= length) { out.push([x0 + ((x1 - x0) * length) / d, y0 + ((y1 - y0) * length) / d]); return out; }
    out.push(path[i]); length -= d;
  }
  return out;
}

class Ribbons {
  position: number[] = []; edge: number[] = []; info: number[] = []; index: number[] = [];
  /** `kind` 0 is a wire under the white coating, 1 is bare gold. */
  add(path: Point[], width: number, z: number | ((i: number) => number), kind: number, block: number, start = 0) {
    path = path.filter((p, i) => !i || Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) > 0.01);
    let along = start;
    path.forEach((p, i) => {
      const a = path[i - 1] ?? p, b = path[i + 1] ?? p;
      const n1 = norm(p[0] - a[0], p[1] - a[1]), n2 = norm(b[0] - p[0], b[1] - p[1]);
      const u = i === 0 ? n2 : n1, v = i === path.length - 1 ? n1 : n2, m = norm(u[0] + v[0], u[1] + v[1]), k = 1 / Math.max(0.5, m[0] * u[0] + m[1] * u[1]);
      if (i) along += Math.hypot(p[0] - a[0], p[1] - a[1]);
      const base = this.position.length / 3, h = typeof z === 'number' ? z : z(i);
      for (const s of [-1, 1]) {
        this.position.push(p[0] - m[1] * s * k * width / 2, -(p[1] + m[0] * s * k * width / 2), h);
        this.edge.push(s, along); this.info.push(kind, block);
      }
      if (i) this.index.push(base - 2, base, base - 1, base - 1, base, base + 1);
    });
    return along;
  }
  /** A round pad with a hole. */
  via([x, y]: Point, r: number, z: number, kind: number, block: number, along = 0) {
    const c = this.position.length / 3, n = 18;
    this.position.push(x, -y, z); this.edge.push(0, along); this.info.push(kind + 2, block);
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI * 2;
      this.position.push(x + Math.cos(a) * r, -(y + Math.sin(a) * r), z); this.edge.push(1, along); this.info.push(kind + 2, block);
      if (i) this.index.push(c, c + i + 1, c + i);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('aEdge', new THREE.Float32BufferAttribute(this.edge, 2));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 2));
    g.setIndex(this.index);
    return g;
  }
}
const norm = (x: number, y: number): Point => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };

const chipAt = { value: new THREE.Vector3() };
const wires = new THREE.ShaderMaterial({
  uniforms: { ...shared, uGrow: { value: 1 } },
  side: THREE.DoubleSide,
  vertexShader: `attribute vec2 aEdge; attribute vec2 aInfo; varying vec2 vEdge; varying vec3 vWorld; flat varying float vKind; varying float vLit; flat varying float vNamed;
    uniform float uLit[${blocks.length}];
    void main() { vEdge = aEdge; vKind = aInfo.x; vNamed = step(0.0, aInfo.y); vLit = aInfo.y < 0.0 ? 0.0 : uLit[int(aInfo.y)]; vWorld = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vEdge; varying vec3 vWorld; flat varying float vKind; varying float vLit; flat varying float vNamed;
    uniform float uTime; uniform float uPulse; uniform float uGrow; uniform float uAny;
    void main() {
      if (vEdge.y > uGrow * 1400.0) discard;
      float bare = mod(vKind, 2.0), round = step(1.5, vKind), d = abs(vEdge.x);
      vec3 coated = mix(vec3(0.56, 0.58, 0.61), vec3(0.17, 0.19, 0.23), vNamed);
      vec3 gold = mix(vec3(0.62, 0.42, 0.17), vec3(0.95, 0.76, 0.44), 0.5 + 0.5 * vEdge.x * (1.0 - round));
      vec3 c = mix(coated, gold * mix(0.62, 1.0, vNamed), bare);
      if (round > 0.5) c = d < 0.46 ? vec3(0.05) : vec3(0.86, 0.68, 0.36);
      vec3 on = mix(vec3(0.0, 0.055, 0.86), vec3(1.0, 0.86, 0.58), bare);
      c = mix(c, on, vLit);
      c = mix(c, vec3(0.8, 0.82, 0.85) * mix(1.0, 0.25, bare), uAny * (1.0 - vLit) * 0.6);
      float pulse = exp(-pow((fract(vEdge.y / 620.0 - uTime * 0.5) - 0.5) * 16.0, 2.0));
      c = mix(c, vec3(0.42, 0.72, 1.0), pulse * vLit * uPulse * 0.9);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

export const boardColour = new THREE.Color('#eceef0');
const board = new THREE.ShaderMaterial({
  uniforms: { ...shared, uChip: chipAt, uBase: { value: boardColour } },
  vertexShader: `varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    varying vec2 vAt; uniform vec3 uChip; uniform vec3 uBase; uniform vec3 uLight;
    float slab(vec2 p, float half_, float r) { vec2 q = abs(p) - half_ + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main() {
      vec2 p = vAt - uChip.xy; float s = uChip.z;
      vec2 away = -normalize(uLight.xy - uChip.xy + 0.001);
      float contact = 1.0 - smoothstep(-0.01 * s, 0.035 * s, slab(p - away * 0.008 * s, s * 0.5, 0.02 * s));
      float soft = 1.0 - smoothstep(-0.16 * s, 0.22 * s, slab(p - away * 0.07 * s, s * 0.5, 0.1 * s));
      vec3 c = uBase * (1.0 - 0.42 * contact) * (1.0 - 0.3 * soft * soft);
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

/** Lays out the board to match the page. Everything is in page pixels. */
export function makeBoard({ chip, targets, width, height, wide }: Layout) {
  const g = new THREE.Group(), s = chip.size, r = new Ribbons();
  chipAt.value.set(chip.x, -chip.y, s);
  const far = 12000;
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(far, far).translate(width / 2, -height / 2, 0), board));

  const u = (s * DIE) / 100, left = chip.x - s * DIE / 2, top = chip.y - s * DIE / 2;
  const die = ([x, y]: Point): Point => [left + x * u, top + y * u];
  const onDie = s * Z.die + 1.02 * u, onBase = s * Z.substrate + 0.25, lead = Math.max(1.5, s * 0.0036);
  const out = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] } as const;

  for (const side of ['left', 'right', 'bottom', 'top'] as const) {
    const [ox, oy] = out[side], flat = ox !== 0, mine = blocks.map((b, i) => ({ ...b, i })).filter((b) => b.side === side);
    // Pads on the die and on the package edge, as distances from the middle of that side.
    const spread = (pad: number): Point[] => {
      const a = (pad - 50) * u, b = (pad - 50) / 50 * s * 0.47, d = s * DIE / 2 - u * 2.05;
      return ([[d, a], [d + s * 0.03, a], [d + s * 0.03 + Math.abs(b - a), b], [s * 0.5, b], [s * 0.5 + s * 0.012, b]] as Point[]).map(([m, n]) => flat ? [chip.x + ox * m, chip.y + n] : [chip.x + n, chip.y + oy * m]);
    };
    const named = mine.map((b) => ({ b, t: targets.find((t) => t.block === b.i) }));
    const reach = (path: Point[]) => path[path.length - 1];
    const lanes = named.length;
    const routes = named.map(({ b, t }, k) => {
      const p = spread(b.pad), end = reach(p);
      const goal: Point = t?.from ?? [end[0] + ox * s * 0.022, end[1] + oy * s * 0.022];
      const leftOf = goal[0] < end[0], rank = leftOf ? k : lanes - 1 - k;
      const path = flat || !t ? sidewaysOr(end, goal, flat) : lengthways(end, goal, end[1] + oy * (19 + rank * 9));
      return { b, t, p, path };
    });

    for (const { b, t, p, path } of routes) {
      const edge = p[0], first: Point = b.via ? b.via[0] : flat ? [side === 'left' ? b.x : b.x + b.w, b.pad] : [b.pad, side === 'top' ? b.y : b.y + b.h];
      let along = r.add([first, ...(b.via?.slice(1) ?? [])].map(die).concat([edge]), lead, onDie, 1, b.i);
      along = r.add(p, lead, (i) => (i > 2 ? 0.4 + (4 - i) * onBase : onBase), 1, b.i, along);
      along = r.add([...path, ...(t ? [t.to] : [])], 2, 0.4, 0, b.i, along);
      if (t) r.via(t.to, 4, 0.5, 0, b.i, along); else r.via(reach(path), 3.4, 0.5, 0, b.i, along);
      r.via(edge, u * 0.8, onDie + 0.1, 1, b.i);
    }

    // The rest of the pads run alongside, then drop to another layer.
    for (const [k, pad] of pads.entries()) {
      if (mine.some((b) => b.pad === pad)) continue;
      const p = spread(pad), end = reach(p), v = ((k * 73) % 29) / 29;
      r.add(p, lead * 0.7, (i) => (i > 2 ? 0.3 + (4 - i) * onBase : onBase), 1, -1);
      let path: Point[];
      if (flat && wide && routes.length > 1) {
        const at = (n: number) => { const a = routes[n], e = reach(a.p); return { from: e[1], to: a.path[a.path.length - 1][1], room: a.path[a.path.length - 1][0] }; };
        let n = routes.findIndex((q) => reach(q.p)[1] > end[1]); if (n < 0) n = routes.length - 1; n = Math.max(1, n);
        const a = at(n - 1), b = at(n), f = (end[1] - a.from) / (b.from - a.from);
        path = cut(sideways(end, [a.room, a.to + (b.to - a.to) * f]), s * (f < 0 || f > 1 ? 0.05 + v * 0.08 : 0.06 + v * 0.24));
      } else path = cut([end, [end[0] + ox * s, end[1] + oy * s]], s * 0.012 + v * 6);
      const stop = r.add(path, 1.25, 0.3, 0, -1);
      r.via(reach(path), 2.7, 0.4, 0, -1, stop);
    }
  }
  const mesh = new THREE.Mesh(r.geometry(), wires);
  mesh.frustumCulled = false;
  g.add(mesh);

  return g;
}
function sidewaysOr(a: Point, b: Point, flat: boolean): Point[] { return flat ? sideways(a, b) : [a, b]; }
export const growth = (wires.uniforms.uGrow as { value: number });
