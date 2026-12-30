import * as THREE from 'three';
import { shared } from './die';
import { blocks, DIE, pads } from './floorplan';
import { wire, type Point } from './letters';
import { holdColour } from './models';
import { smallParts, Z } from './package';
import { Router, type Box } from './route';

/** Everything the board has to fit around, measured from the page in page pixels. */
export interface Layout {
  chip: { x: number; y: number; size: number };
  /** The small models, and the block of the chip each one is wired to. */
  tiles: (Box & { block: number })[];
  /** Lines of the name, each with the box it has to fill. */
  name: (Box & { text: string })[];
  /** Text to keep clear of. */
  keep: Box[];
  width: number; height: number;
  /** The size of one design pixel. */
  unit: number;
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
      if (i) this.index.push(base - 2, base - 1, base, base - 1, base + 1, base);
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
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.position.map((_, i) => +(i % 3 === 2)), 3));
    g.setAttribute('aEdge', new THREE.Float32BufferAttribute(this.edge, 2));
    g.setAttribute('aInfo', new THREE.Float32BufferAttribute(this.info, 2));
    g.setIndex(this.index);
    return g;
  }
}
const norm = (x: number, y: number): Point => { const d = Math.hypot(x, y) || 1; return [x / d, y / d]; };
/** Steady random numbers, so the board looks the same each time. */
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export const pointerAt = { value: new THREE.Vector2(-9999, -9999) };
export const growth = { value: 1 };
const unit = { value: 1 };

// Traces. Gold where the metal is bare, and paler purple where it runs under the coating.
const wires = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, metalness: 1, roughness: 0.4, envMapIntensity: 0.5 });
wires.onBeforeCompile = (m) => {
  holdColour(m);
  Object.assign(m.uniforms, shared, { uPointer: pointerAt, uGrow: growth, uUnit: unit });
  m.vertexShader = m.vertexShader.replace('#include <common>', `#include <common>
    attribute vec2 aEdge; attribute vec2 aInfo; varying vec2 vEdge; varying vec2 vFlat; flat varying float vKind; varying float vLit; flat varying float vNamed; uniform float uLit[${blocks.length}];`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\n vEdge = aEdge; vKind = aInfo.x; vNamed = aInfo.y; vLit = aInfo.y < 0.0 ? 0.0 : uLit[int(aInfo.y)]; vFlat = position.xy;');
  m.fragmentShader = m.fragmentShader.replace('#include <common>', `#include <common>
    varying vec2 vEdge; varying vec2 vFlat; flat varying float vKind; varying float vLit; flat varying float vNamed;
    uniform float uTime; uniform float uPulse; uniform float uGrow; uniform float uAny; uniform float uUnit; uniform vec2 uPointer;`)
    .replace('#include <color_fragment>', /* glsl */ `
      if (vEdge.y > uGrow * 1500.0 * uUnit) discard;
      float cut = step(3.5, vKind), bare = mod(vKind, 2.0) * (1.0 - cut), round = step(1.5, vKind) * (1.0 - cut), d = abs(vEdge.x), name = step(vNamed, -1.5);
      vec3 gold = mix(vec3(0.5, 0.2, 0.028), vec3(0.86, 0.46, 0.1), 0.5 + 0.5 * vEdge.x * (1.0 - round));
      diffuseColor.rgb = cut > 0.5 ? MASK : mix(vec3(0.1, 0.04, 0.27), gold, bare);
      if (round > 0.5) { diffuseColor.rgb = d < 0.45 ? vec3(0.012, 0.006, 0.03) : gold; bare = step(0.45, d); }
      diffuseColor.rgb *= 1.0 - 0.55 * uAny * (1.0 - vLit) * bare * (1.0 - name);`.replace('MASK', 'vec3(0.0225, 0.0062, 0.078)'))
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(0.5, 0.42, bare);')
    .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = mix(0.0, 1.0, bare);')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular *= 1.0 - 0.86 * cut; reflectedLight.indirectSpecular *= 1.0 - 0.86 * cut;')
    .replace('#include <emissivemap_fragment>', /* glsl */ `
      float pulse = exp(-pow((fract(vEdge.y / (520.0 * uUnit) - uTime * 0.55) - 0.5) * 11.0, 2.0));
      float near = exp(-dot(vFlat - uPointer, vFlat - uPointer) / (9000.0 * uUnit * uUnit));
      totalEmissiveRadiance += (1.0 - cut) * (vec3(1.0, 0.62, 0.2) * vLit * 0.55 + vec3(0.5, 0.85, 1.0) * pulse * vLit * uPulse * 1.6);
      totalEmissiveRadiance += name * bare * vec3(1.0, 0.72, 0.34) * (0.1 + 0.5 * near + 0.5 * uPulse * exp(-pow((fract((vFlat.x + vFlat.y * 0.6) / (2600.0 * uUnit) - uTime * 0.09) - 0.5) * 22.0, 2.0)));`);
};

const board = new THREE.MeshPhysicalMaterial({ color: 0x25104a, roughness: 0.4, metalness: 0, specularIntensity: 0.14 });
board.onBeforeCompile = (m) => {
  Object.assign(m.uniforms, { uUnit: unit, uAny: shared.uAny });
  m.vertexShader = m.vertexShader.replace('#include <common>', '#include <common>\n varying vec2 vFlat;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vFlat = position.xy;');
  m.fragmentShader = m.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
    varying vec2 vFlat; uniform float uUnit; uniform float uAny;
    float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
    float hatch(float x, float duty) { float w = fwidth(x), f = abs(fract(x) - 0.5) * 2.0; return mix(smoothstep(duty - w * 1.5, duty + w * 1.5, f), 1.0 - duty, smoothstep(0.4, 1.0, w)); }`)
    .replace('#include <color_fragment>', /* glsl */ `
      vec2 q = vFlat / uUnit;
      // Copper poured under the coating: a woven ground in some places, solid in others, with stepped edges.
      vec2 z = q / 210.0; float zone = step(0.5, grain(z + vec2(3.0, 8.0)));
      float weave = max(hatch((q.x + q.y) / 13.0, 0.72), hatch((q.x - q.y) / 13.0, 0.72));
      diffuseColor.rgb = vec3(0.0225, 0.0062, 0.078) * (1.0 + 0.55 * weave * zone + 0.1 * (grain(q * 1.4) - 0.5));`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = 0.36 + 0.1 * grain(q * 0.9);');
};

/** Lays out the board to match the page. Everything is in page pixels. */
export function makeBoard({ chip, tiles, name, keep, width, height, unit: k }: Layout) {
  const g = new THREE.Group(), s = chip.size, r = new Ribbons(), random = dice(7);
  unit.value = k;
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).translate(width / 2, -height / 2, 0), board);
  plane.receiveShadow = true;
  g.add(plane);

  // ---- Where traces can go
  const step = Math.max(5, 7.5 * k), way = new Router(width, height, step), body = { x: chip.x - s / 2, y: chip.y - s / 2, w: s, h: s };
  way.block(body, 400, step * 0.6);
  for (const b of keep) way.block(b, 60, step * 0.5);
  for (const t of tiles) way.block(t, 24, step * 0.4);
  for (const n of name) way.block(n, 90, step * 0.6);

  const w = (s * DIE) / 100, left = chip.x - (s * DIE) / 2, top = chip.y - (s * DIE) / 2;
  const die = ([x, y]: Point): Point => [left + x * w, top + y * w];
  const onDie = s * Z.die + 1.02 * w, onBase = s * Z.substrate + 0.25, lead = Math.max(1.5, s * 0.0036);
  const out = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] } as const, facing = { right: 0, bottom: 2, left: 4, top: 6 } as const;
  const sides = ['left', 'right', 'bottom', 'top'] as const;
  const spread = (side: (typeof sides)[number], pad: number): Point[] => {
    const [ox, oy] = out[side], a = (pad - 50) * w, b = ((pad - 50) / 50) * s * 0.47, d = (s * DIE) / 2 - w * 2.05;
    return ([[d, a], [d + s * 0.03, a], [d + s * 0.03 + Math.abs(b - a), b], [s * 0.5, b], [s * 0.5 + s * 0.012, b]] as Point[]).map(([m, n]) => (ox ? [chip.x + ox * m, chip.y + n] : [chip.x + n, chip.y + oy * m]));
  };
  const rise = (i: number) => (i > 2 ? 0.4 + (4 - i) * onBase : onBase);

  // ---- One gold trace from each block to its model
  const nets = blocks.map((b, i) => ({ b, i, t: tiles.find((t) => t.block === i) })).filter((n) => n.t).sort((m, n) => far(m) - far(n));
  function far({ t }: { t?: Box }) { return Math.hypot(t!.x + t!.w / 2 - chip.x, t!.y + t!.h / 2 - chip.y); }
  for (const { b, i, t } of nets) {
    const p = spread(b.side, b.pad), end = p[p.length - 1];
    const first: Point = b.via ? b.via[0] : b.side === 'left' || b.side === 'right' ? [b.side === 'left' ? b.x : b.x + b.w, b.pad] : [b.pad, b.side === 'top' ? b.y : b.y + b.h];
    let along = r.add([first, ...(b.via?.slice(1) ?? [])].map(die).concat([p[0]]), lead, onDie, 1, i);
    along = r.add(p, lead, rise, 1, i, along);
    r.via(p[0], w * 0.8, onDie + 0.1, 1, i);
    const m = step * 0.9, goals: Point[] = [0.3, 0.5, 0.7].flatMap((f): Point[] => [[t!.x - m, t!.y + t!.h * f], [t!.x + t!.w + m, t!.y + t!.h * f]]).concat([[t!.x + t!.w * 0.3, t!.y - m], [t!.x + t!.w * 0.7, t!.y - m]]);
    const [ox, oy] = out[b.side], path = way.route([end[0] + ox * step, end[1] + oy * step], facing[b.side], goals);
    if (!path) continue;
    const last = path[path.length - 1], into: Point = [Math.min(t!.x + t!.w - 4 * k, Math.max(t!.x + 4 * k, last[0])), Math.min(t!.y + t!.h - 4 * k, Math.max(t!.y + 4 * k, last[1]))];
    r.add([end, ...path, into], 2.6 * k, 0.42, 1, i, along);
  }

  // ---- The name, with a few wires running up into it
  for (const n of name) {
    const text = wire(n.text, 5), f = n.w / text.width;
    for (const [i, stroke] of text.strokes.entries()) {
      const put = (q: Point[]): Point[] => q.map(([a, b]) => [n.x + a * f, n.y + b * f]);
      const z = 0.5 + (i % 6) * 0.12; // later strokes pass over earlier ones
      r.add(put(stroke.path), f * 1.24, z, 4, -2);
      for (const q of stroke.wires) r.add(put(q), f * 0.13, z + 0.06, 1, -2, (n.x + stroke.path[0][0] * f) * 0.6);
    }
  }

  // ---- The rest of the pads go somewhere else on the board
  for (const side of sides) for (const pad of pads) {
    if (blocks.some((b) => b.side === side && b.pad === pad)) continue;
    const p = spread(side, pad), end = p[p.length - 1], [ox, oy] = out[side];
    r.add(p, lead * 0.7, rise, 1, -1);
    const path = way.wander([end[0] + ox * step, end[1] + oy * step], facing[side], 5 + random() * 46, random);
    const stop = r.add([end, ...path], 1.7 * k, 0.3, 0, -1);
    r.via(path[path.length - 1], 3.4 * k, 0.4, 1, -1, stop);
  }
  for (let i = 0; i < (width * height) / (9000 * k * k); i++) {
    const c = Math.floor(random() * way.cols * way.rows);
    if (!way.free(c)) continue;
    const from = way.at(c), path = way.wander(from, Math.floor(random() * 4) * 2, 4 + random() * 34, random);
    if (path.length < 2) continue;
    r.via(from, 3.4 * k, 0.4, 1, -1);
    r.via(path[path.length - 1], 3.4 * k, 0.4, 1, -1, r.add(path, 1.7 * k, 0.3, 0, -1));
  }

  // ---- Small parts wherever there's room
  const kinds: [number, number, number, number][] = [[9, 5, 4.4, 0xa58a70], [13, 7, 6, 0xb39a80], [9, 5, 2.4, 0x15131c], [17, 9, 5, 0x15131c]], lists = kinds.map(() => [] as [number, number, number, number, boolean][]);
  const { cols } = way;
  for (let i = 0; i < (width * height) / (1500 * k * k); i++) {
    const c = Math.floor(random() * way.cols * way.rows), n = Math.floor(random() ** 1.6 * 4), turned = random() < 0.5, [a, b] = turned ? [1, n > 2 ? 2 : 1] : [n > 2 ? 2 : 1, 1];
    let ok = c % cols > a && c % cols < cols - a - 1;
    for (let y = -b; ok && y <= b; y++) for (let x = -a; x <= a; x++) if (!way.free(c + y * cols + x)) { ok = false; break; }
    if (!ok) continue;
    for (let y = -b; y <= b; y++) for (let x = -a; x <= a; x++) way.used[c + y * cols + x] = 1;
    const [x, y] = way.at(c), [q, h] = kinds[n];
    lists[n].push([x, -y, (turned ? h : q) * k, (turned ? q : h) * k, turned]);
  }
  lists.forEach((list, n) => { if (list.length) { const parts = smallParts(list, 0.3, kinds[n][2] * k, kinds[n][3]); parts.children.forEach((m) => { m.castShadow = m.receiveShadow = true; }); g.add(parts); } });

  const mesh = new THREE.Mesh(r.geometry(), wires);
  mesh.frustumCulled = false; mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}
