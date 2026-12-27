// A small turbine charging a battery through a controller, which cuts the charge once the battery is full.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Crowd, box, chase, clamp, during, mesh, mix, noise, peg, solid, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';
import { blade } from './liftwerx';

export const shot: Shot = {
  pitch: 25, w: 5.4, h: 4.7, lift: 2.9, sun: [-68, 46],
  wide: { x: 0.42, y: 0, fw: 0.54, fh: 0.84 },
  tall: { x: 0, y: 0.27, fw: 0.92, fh: 0.62 },
};
const CELLS = 8;
export function build(): Piece {
  const group = new THREE.Group(), white = solid('#ffffff', { roughness: 0.5, side: THREE.DoubleSide }), ink = solid('#1a1023'), clay = solid('#e4502e');
  const mill = new THREE.Group();
  mill.position.set(-2.4, 0, -0.9);
  mill.add(mesh(new THREE.CylinderGeometry(0.12, 0.2, 4.7, 18).translate(0, 2.35, 0), white), mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.2, 30).translate(0, 0.1, 0), ink));
  const head = new THREE.Group();
  head.position.y = 4.85;
  head.rotation.y = 0.5;
  head.add(mesh(new THREE.CapsuleGeometry(0.3, 0.9, 8, 20).rotateX(Math.PI / 2), clay));
  head.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 10).rotateX(Math.PI / 2).translate(0, 0.05, -1.4), ink));
  const fin = new THREE.Shape([[0, -0.55], [0.95, -0.75], [0.95, 0.75], [0, 0.35]].map(([x, y]) => new THREE.Vector2(x, y)));
  head.add(mesh(new THREE.ExtrudeGeometry(fin, { depth: 0.07, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-0.035, 0.05, -1.7), clay));
  const rotor = new THREE.Group();
  rotor.position.z = 0.82;
  rotor.add(mesh(new THREE.SphereGeometry(0.24, 18, 12), ink));
  const geo = blade(2.05);
  for (let i = 0; i < 3; i++) { const b = mesh(geo, white), arm = new THREE.Group(); b.position.y = 0.12; arm.rotation.z = (i / 3) * Math.PI * 2; arm.add(b); rotor.add(arm); }
  head.add(rotor);
  mill.add(head);
  group.add(mill);

  // The controller: a green circuit board with a few parts and a status light.
  const unit = new THREE.Group();
  unit.position.set(0.9, 0, 0.6);
  unit.add(mesh(new RoundedBoxGeometry(1.9, 0.14, 1.5, 2, 0.05).translate(0, 0.42, 0), solid('#0f7a45')));
  for (const [x, z] of [[-0.8, -0.6], [0.8, -0.6], [-0.8, 0.6], [0.8, 0.6]]) { const leg = box(0.1, 0.36, 0.1, white); leg.position.set(x, 0, z); unit.add(leg); }
  unit.add(mesh(new THREE.BoxGeometry(0.6, 0.14, 0.6).translate(-0.05, 0.56, 0), ink));
  for (const x of [-0.65, -0.65 + 0.32]) unit.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.42, 18).translate(x, 0.7, -0.45), solid('#1f6fe0')));
  unit.add(mesh(new THREE.TorusGeometry(0.22, 0.09, 10, 24).rotateX(Math.PI / 2).translate(0.62, 0.58, 0.3), solid('#d98a3a')));
  const led = solid('#e2ff3d', { emissive: '#e2ff3d', emissiveIntensity: 0.8 });
  unit.add(mesh(new THREE.SphereGeometry(0.1, 14, 10).translate(0.7, 0.58, -0.45), led));
  group.add(unit);

  // The battery: eight blocks that light up as it fills.
  const pack = new THREE.Group();
  pack.position.set(3.7, 0, 0.1);
  for (const [w, h, d, x, y, z] of [[2.1, 0.2, 1.7, 0, 0, 0], [2.1, 0.2, 1.7, 0, 3.62, 0], [0.14, 3.6, 0.14, -0.95, 0.1, 0.75], [0.14, 3.6, 0.14, 0.95, 0.1, 0.75], [0.14, 3.6, 0.14, -0.95, 0.1, -0.75], [0.14, 3.6, 0.14, 0.95, 0.1, -0.75]]) { const b = box(w, h, d, ink); b.position.set(x, y, z); pack.add(b); }
  const knob = box(0.7, 0.22, 0.7, ink);
  knob.position.y = 3.82;
  pack.add(knob);
  const cells = new Crowd(new RoundedBoxGeometry(1.65, 0.36, 1.35, 2, 0.05).translate(0, 0.18, 0), solid('#ffffff'), CELLS);
  const empty = new THREE.Color('#f3c6d4'), full = new THREE.Color('#e2ff3d'), c = new THREE.Color();
  for (let i = 0; i < CELLS; i++) { cells.put(i, 0, 0.25 + i * 0.42, 0); cells.setColorAt(i, empty); }
  cells.done();
  pack.add(cells);
  group.add(pack);

  // Cables, with beads of current moving along them.
  const paths = [[[-2.4, 0.06, 0], [-1.6, 0.06, 1.2], [-0.6, 0.06, 1.1], [0.05, 0.3, 0.7]], [[1.8, 0.3, 0.7], [2.2, 0.06, 1.3], [2.7, 0.06, 1], [3, 0.2, 0.7]]].map((q) => new THREE.CatmullRomCurve3(q.map(([x, y, z]) => new THREE.Vector3(x, y, z))));
  for (const q of paths) group.add(mesh(new THREE.TubeGeometry(q, 40, 0.06, 8), ink));
  const beads = new Crowd(new THREE.SphereGeometry(0.12, 12, 8), solid('#e2ff3d', { emissive: '#a8c000', emissiveIntensity: 0.6 }), 12), at = new THREE.Vector3();
  group.add(beads);

  const N = 26, streaks = new Crowd(new RoundedBoxGeometry(1.5, 0.045, 0.045, 1, 0.02), new THREE.MeshBasicMaterial({ color: '#ffffff' }), N);
  streaks.castShadow = false;
  group.add(streaks);

  let wind = 0.25, speed = 0.3, charge = 0.12, level = 0.12, flow = 0, blow = 0, touched = false, held = false;
  const gust = () => {
    // The first gust starts from a nearly empty battery, and a full one drains so it can go again.
    if (!touched || held) charge = 0.1;
    held = false;
    wind = Math.min(1.7, wind + 0.85);
    touched = true;
    tick();
  };
  return {
    group,
    targets: [mill, pack, unit],
    tap() { gust(); },
    tags: [{ label: () => (held && touched ? 'Again' : 'Wind'), on: peg(mill, 0, 6.75, 0), press: gust }],
    status: () => (!touched ? '' : held ? 'Battery full, charging stopped' : `Battery ${Math.round(level * 100)}%`),
    update({ dt, p }) {
      wind = chase(wind, 0.25 + (touched ? 0 : p * 0.5), 0.55, dt);
      speed = chase(speed, wind, 2.2, dt);
      rotor.rotation.z -= dt * speed * 9;
      if (!touched) charge = mix(0.12, 1, during(p, 0.35, 0.95));
      else if (!held) charge = Math.min(1, charge + dt * speed * 0.17);
      level = chase(level, charge, 6, dt);
      held = charge >= 1;
      for (let i = 0; i < CELLS; i++) cells.setColorAt(i, c.copy(empty).lerp(full, clamp(level * CELLS - i)));
      cells.instanceColor!.needsUpdate = true;
      led.color.set(held ? '#e4502e' : '#e2ff3d');
      led.emissive.set(held ? '#e4502e' : '#e2ff3d');
      flow += dt * speed * 1.1;
      for (let i = 0; i < 12; i++) {
        const second = i >= 6, t = (flow + (i % 6) / 6) % 1;
        paths[second ? 1 : 0].getPoint(t, at);
        beads.put(i, at.x, at.y + 0.05, at.z, second && held ? 0 : 1);
      }
      beads.done();
      blow += dt * (1.5 + wind * 6);
      const gusty = clamp((wind - 0.3) * 1.6);
      for (let i = 0; i < N; i++) {
        const t = (blow * (0.6 + noise(i, 3) * 0.5) + noise(i, 1) * 14) % 14, d = 5.5 - t;
        // Blowing in from the front right, the way the turbine faces.
        const y = 2.4 + noise(i, 5) * 4.4, side = (noise(i, 7) - 0.5) * 5;
        streaks.put(i, -2.4 + Math.sin(0.5) * d + Math.cos(0.5) * side, y, -0.9 + Math.cos(0.5) * d - Math.sin(0.5) * side, gusty * Math.sin(Math.PI * clamp(t / 14)), 1, 1, 0.5 - Math.PI / 2);
      }
      streaks.done();
    },
  };
}
