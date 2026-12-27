// A conveyor with three chutes. The sorter is switched off, so the visitor decides where each parcel goes.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Crowd, box, chase, clamp, ease, mesh, mix, peg, solid, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 34, w: 6.3, h: 4.3, lift: 0.7, sun: [-50, 38],
  wide: { x: 0.4, y: 0.02, fw: 0.55, fh: 0.8 },
  tall: { x: 0, y: 0.26, fw: 0.97, fh: 0.6 },
};
const COLOURS = ['#ffffff', '#8cc0ff', '#ffa3c0'];
const LANES = [-2.7, 0.2, 3.1], Z = -1.7, TOP = 1.3, SPEED = 1.15, START = -7.4, GAP = 2.05, COUNT = 7;
interface Parcel { m: THREE.Group; colour: number; x: number; tagged: boolean; lane: number; t: number; hop: number }

export function build(): Piece {
  const group = new THREE.Group();
  const ink = solid('#1a1023', { roughness: 0.6 }), belt = solid('#3a2a48'), rail = solid('#ffffff'), tape = solid('#d9b98a');
  const paints = COLOURS.map((c) => solid(c, { roughness: 0.65 }));

  // The main belt, with stripes that show it moving.
  const bed = mesh(new THREE.BoxGeometry(13, 0.3, 1.5).translate(0.2, TOP - 0.17, Z), belt);
  group.add(bed);
  const back = mesh(new THREE.BoxGeometry(13, 0.42, 0.12).translate(0.2, TOP, Z - 0.8), rail);
  const front = mesh(new THREE.BoxGeometry(13, 0.2, 0.12).translate(0.2, TOP - 0.16, Z + 0.8), rail);
  group.add(back, front);
  for (let x = -5.6; x < 7; x += 2.9) for (const z of [Z - 0.7, Z + 0.7]) { const leg = box(0.16, TOP - 0.3, 0.16, ink); leg.position.set(x, 0, z); group.add(leg); }
  const stripes = new Crowd(new THREE.BoxGeometry(0.07, 0.02, 1.4), solid('#5b4a6b'), 16);
  stripes.castShadow = false;
  group.add(stripes);
  // Parcels come out of one tunnel and leave through the other.
  for (const x of [-6.1, 6.5]) {
    const t = mesh(new RoundedBoxGeometry(1.7, 2.1, 2.2, 4, 0.12).translate(x, TOP + 0.75, Z), rail);
    const mouth = mesh(new THREE.BoxGeometry(0.06, 1.35, 1.5).translate(x + (x < 0 ? 0.85 : -0.85), TOP + 0.7, Z), ink);
    group.add(t, mouth);
  }

  // Three chutes, each ending in a bin of its own colour.
  const chute = (() => {
    const g = new THREE.BoxGeometry(1.5, 0.1, 2.9).rotateX(0.27);
    return g.translate(0, 0.86, Z + 2.2);
  })();
  const slots: THREE.Mesh[][] = [], bins: THREE.Group[] = [], slides: THREE.MeshStandardMaterial[] = [];
  const parcel = new RoundedBoxGeometry(0.95, 0.8, 0.95, 3, 0.06), strap = new THREE.BoxGeometry(0.2, 0.82, 0.97);
  LANES.forEach((x, k) => {
    slides.push(solid(COLOURS[k], { roughness: 0.65, emissive: '#e2ff3d', emissiveIntensity: 0 }));
    const c = mesh(chute, slides[k]);
    c.position.x = x;
    group.add(c);
    for (const s of [-0.8, 0.8]) { const r = mesh(new THREE.BoxGeometry(0.1, 0.3, 2.9).rotateX(0.27).translate(0, 0.98, Z + 2.2), ink); r.position.x = x + s; group.add(r); }
    const bin = new THREE.Group();
    bin.position.set(x, 0, 3.05);
    for (const [w, d, bx, bz] of [[2.1, 0.12, 0, -0.95], [2.1, 0.12, 0, 0.95], [0.12, 1.9, -1, 0], [0.12, 1.9, 1, 0]]) { const wall = box(w, 0.85, d, paints[k]); wall.position.set(bx, 0, bz); bin.add(wall); }
    const floor = box(2, 0.08, 1.9, ink);
    bin.add(floor);
    slots[k] = [];
    for (let i = 0; i < 4; i++) {
      const m = mesh(parcel, paints[k]);
      m.scale.setScalar(0.92);
      m.position.set((i % 2 ? 0.46 : -0.46) * (i > 2 ? 0 : 1), 0.46 + (i > 1 ? 0.68 : 0), (i > 1 ? -0.1 : 0.05));
      m.rotation.y = [0.1, -0.16, 0.4, 0.2][i];
      m.visible = false;
      bin.add(m);
      slots[k].push(m);
    }
    bins.push(bin);
    group.add(bin);
  });

  const parcels: Parcel[] = Array.from({ length: COUNT }, (_, i) => {
    const m = new THREE.Group(), colour = [0, 2, 1, 0, 1, 2, 1][i];
    m.add(mesh(parcel, paints[colour]), mesh(strap, tape));
    group.add(m);
    return { m, colour, x: START + i * GAP + 1.4, tagged: false, lane: -1, t: 0, hop: 0 };
  });
  const paintParcel = (p: Parcel, c: number) => { p.colour = c; (p.m.children[0] as THREE.Mesh).material = paints[c]; };

  let right = 0, wrong = 0, shake = 0, shakeLane = 0, touched = false, over: Parcel | undefined, wanted = false;
  /** The chute a parcel would take if it were pushed now. */
  const chuteFor = (p: Parcel) => LANES.findIndex((x) => p.x < x - 0.1);
  const loose = (p?: Parcel) => !!p && p.lane < 0 && !p.tagged && p.x > -5.2 && chuteFor(p) >= 0;
  const tag = (p: Parcel) => {
    if (!loose(p)) return;
    // The first push starts the count, with empty bins.
    if (!touched) { touched = true; right = wrong = 0; slots.flat().forEach((m) => { m.visible = false; }); }
    p.tagged = true; p.hop = 1;
    tick();
  };
  /** The parcel that's about to pass the chute of its own colour. */
  const best = () => parcels.filter((p) => loose(p) && chuteFor(p) === p.colour).sort((a, b) => LANES[a.colour] - a.x - (LANES[b.colour] - b.x))[0];
  const hand = peg(group, -2.7, TOP + 0.85, Z);
  const land = (p: Parcel) => {
    const k = p.lane;
    if (k !== p.colour) { shake = 1; shakeLane = k; }
    if (p.tagged) { if (k === p.colour) right++; else wrong++; }
    const free = slots[k].find((m) => !m.visible) ?? (slots[k].forEach((m) => { m.visible = false; }), slots[k][0]);
    free.material = paints[p.colour];
    free.visible = true;
    // Back to the start of the line, behind the last parcel.
    p.lane = -1; p.tagged = false; p.t = 0;
    p.x = Math.min(START, ...parcels.filter((q) => q !== p && q.lane < 0).map((q) => q.x)) - GAP + Math.random() * 0.5;
    paintParcel(p, Math.floor(Math.random() * 3));
  };
  return {
    group,
    targets: parcels.map((p) => p.m),
    tap(m) { const p = parcels.find((q) => q.m === m); if (p) tag(p); },
    can: (m) => loose(parcels.find((q) => q.m === m)),
    hover(m) { over = parcels.find((q) => q.m === m); },
    tags: [{ label: 'Push', on: hand, press() { const p = best(); if (p) tag(p); else wanted = true; } }],
    status: () => (!touched || right + wrong === 0 ? '' : wrong ? `${right} right, ${wrong} wrong` : `${right} right`),
    update({ dt, p: scroll, time }) {
      const auto = scroll > 0.55 && !touched, next = best();
      if (next) {
        hand.position.x = chase(hand.position.x, next.x, 9, dt);
        if (wanted) { wanted = false; tag(next); }
      }
      const lit = loose(over) ? chuteFor(over!) : -1;
      slides.forEach((m, k) => { m.emissiveIntensity = chase(m.emissiveIntensity, k === lit ? 0.55 : 0, 14, dt); });
      for (let i = 0; i < 16; i++) stripes.put(i, ((i * 0.8 + time * SPEED) % 12.8) - 6.2, TOP - 0.005, Z);
      stripes.done();
      for (const p of parcels) {
        p.hop = Math.max(0, p.hop - dt * 3.2);
        if (p.lane < 0) {
          const before = p.x;
          p.x += SPEED * dt;
          const k = LANES.findIndex((x) => before < x && p.x >= x);
          if (k >= 0 && (p.tagged || (auto && k === p.colour))) { p.lane = k; p.t = 0; }
          if (p.x > 6.6) p.x = Math.min(...parcels.filter((q) => q.lane < 0).map((q) => q.x)) - GAP;
          p.m.position.set(p.x, TOP + 0.4 + Math.sin(Math.PI * p.hop) * 0.5 + (p === over && loose(p) ? 0.12 : 0), Z);
          p.m.rotation.set(0, 0, 0);
          p.m.visible = p.x > -6.2;
        } else {
          p.t += dt / 1.15;
          const a = ease(clamp(p.t / 0.35)), b = clamp((p.t - 0.35) / 0.65), run = b * b;
          p.m.position.set(LANES[p.lane], mix(TOP + 0.4, 0.8, run) + Math.sin(Math.PI * a) * 0.12, mix(mix(Z, Z + 0.95, a), 3.05, run));
          p.m.rotation.x = 0.27 * a * (1 - Math.max(0, b * 5 - 4));
          if (p.t >= 1) land(p);
        }
      }
      shake = Math.max(0, shake - dt * 2);
      bins.forEach((b, k) => { b.rotation.z = k === shakeLane ? Math.sin(shake * 26) * 0.07 * shake : 0; });
    },
  };
}
