// A truck to inspect, with the checklist on a tablet beside it. One of the headlights is out.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Crowd, clamp, chase, flat, mesh, noise, paint, peg, slab, solid, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 25, w: 5.7, h: 3.5, lift: 1.4, sun: [-50, 38],
  wide: { x: 0.42, y: -0.02, fw: 0.55, fh: 0.78 },
  ball: { wide: [0.06, -0.7], tall: [0.84, 0.06] },
  tall: { x: 0, y: 0.27, fw: 0.97, fh: 0.6 },
};
const SPOTS: [string, number, number, number][] = [
  ['Trailer', -2.6, 2.6, 1.25], ['Rear tires', -3.1, 0.62, 1.35], ['Fuel tank', 1.05, 0.75, 1.3], ['Front tire', 3.15, 0.62, 1.35], ['Headlight', 4.05, 1.15, 0.85],
];

export function build(): Piece {
  const group = new THREE.Group(), truck = new THREE.Group();
  const white = solid('#ffffff', { roughness: 0.5 }), cabin = solid('#1f6fe0', { roughness: 0.42 }), ink = solid('#1a1023', { roughness: 0.6 }), steel = solid('#cfd4dc', { roughness: 0.35, metalness: 0.2 }), glass = solid('#22304a', { roughness: 0.2 });
  const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = truck) => { const x = mesh(g, m); parent.add(x); return x; };

  const trailer = new THREE.Group();
  truck.add(trailer);
  add(new RoundedBoxGeometry(6, 2.75, 2.3, 3, 0.07).translate(-1.55, 2.4, 0), white, trailer);
  for (const z of [1.16, -1.16]) {
    add(new THREE.BoxGeometry(5.9, 0.34, 0.02).translate(-1.55, 1.45, z), cabin, trailer);
    add(new THREE.BoxGeometry(5.9, 0.12, 0.02).translate(-1.55, 1.8, z), solid('#e2ff3d'), trailer);
  }
  add(new THREE.BoxGeometry(8.2, 0.24, 1.2).translate(-0.4, 0.86, 0), ink);
  // The cab: a sloped front, a windscreen and side windows.
  const profile = new THREE.Shape([[1.75, 0.75], [4, 0.75], [4.05, 1.75], [3.72, 2.95], [3.4, 3.2], [1.75, 3.2]].map(([x, y]) => new THREE.Vector2(x, y)));
  add(new THREE.ExtrudeGeometry(profile, { depth: 2.1, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 3 }).translate(0, 0, -1.05), cabin);
  const pane = new THREE.Shape([[2.35, 1.95], [3.72, 1.95], [3.5, 2.85], [2.35, 2.85]].map(([x, y]) => new THREE.Vector2(x, y)));
  for (const z of [1.115, -1.145]) add(new THREE.ExtrudeGeometry(pane, { depth: 0.03, bevelEnabled: false }).translate(0, 0, z), glass);
  const screen = add(new THREE.BoxGeometry(0.05, 1.05, 1.85), glass);
  screen.position.set(3.99, 2.36, 0);
  screen.rotation.z = 0.27;
  add(new THREE.BoxGeometry(0.1, 0.5, 1.3).translate(4.1, 1.42, 0), ink);
  add(new RoundedBoxGeometry(0.32, 0.36, 2.35, 3, 0.08).translate(4.08, 0.72, 0), steel);
  for (const z of [1.28, -1.28]) add(new RoundedBoxGeometry(0.12, 0.62, 0.24, 2, 0.05).translate(3.72, 2.3, z), ink);
  const stack = add(new THREE.CylinderGeometry(0.09, 0.09, 1.9, 14).translate(1.62, 2.75, -0.85), steel);
  void stack;
  const lamps = [0.82, -0.82].map((z) => add(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 22).rotateZ(Math.PI / 2).translate(4.13, 1.2, z), solid('#fff3a0', { emissive: '#ffd94a', emissiveIntensity: 0 })));
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.4, 24, 1, true).rotateZ(Math.PI / 2).translate(5.35, 1.1, 0.82), new THREE.MeshBasicMaterial({ color: '#fff6b0', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  truck.add(beam);
  const tank = add(new THREE.CylinderGeometry(0.36, 0.36, 1.25, 26).rotateZ(Math.PI / 2).translate(1.05, 0.75, 0.85), steel);

  const tyre = new THREE.CylinderGeometry(0.55, 0.55, 0.4, 30).rotateX(Math.PI / 2), hub = new THREE.CylinderGeometry(0.27, 0.27, 0.42, 8).rotateX(Math.PI / 2), wheels: THREE.Group[] = [];
  for (const x of [-3.7, -2.5, 0, 3.15]) for (const z of [0.98, -0.98]) {
    const w = new THREE.Group();
    w.position.set(x, 0.55, z);
    add(tyre, ink, w); add(hub, white, w);
    wheels.push(w);
    truck.add(w);
  }
  truck.scale.setScalar(0.98);
  truck.rotation.y = -0.42;
  truck.position.set(0.55, 0, -0.5);
  group.add(truck);

  // The road, and the dashes that slide past once the truck is moving.
  const road = new THREE.Group(), dashes: THREE.Mesh[] = [];
  road.rotation.y = -0.42;
  road.position.set(0.55, 0, -0.5);
  for (let i = 0; i < 9; i++) { const d = paint(flat(1.1, 0.12), '#ffffff', 3); d.position.z = 2.15; dashes.push(d); road.add(d); }
  group.add(road);

  // Rings mark what's left to check, and turn into ticks.
  const ring = new THREE.TorusGeometry(0.34, 0.07, 10, 30), mark = solid('#e2ff3d', { emissive: '#b4d000', emissiveIntensity: 0.5 }), bad = solid('#e4502e', { emissive: '#e4502e', emissiveIntensity: 0.5 });
  const tick2 = new THREE.Shape([[-0.24, 0.02], [-0.12, 0.14], [-0.03, 0.03], [0.2, 0.28], [0.31, 0.17], [-0.03, -0.18]].map(([x, y]) => new THREE.Vector2(x, y)));
  const checkGeo = new THREE.ExtrudeGeometry(tick2, { depth: 0.09, bevelEnabled: false });
  const spots = SPOTS.map(([name, x, y, z]) => {
    const g = new THREE.Group(), r = mesh(ring, mark), c = mesh(checkGeo, mark), hit = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    r.castShadow = c.castShadow = false;
    g.position.set(x, y, z + 0.25);
    if (name === 'Headlight') { g.position.set(4.45, 1.2, 0.95); }
    g.rotation.y = 0.42;
    g.add(r, c, hit);
    truck.add(g);
    return { name, g, r, c, done: false, t: 0 };
  });

  // The tablet. Its rows fill in as parts are checked.
  const tablet = new THREE.Group();
  const face = new THREE.Shape([[-1.05, 0], [1.05, 0], [1.05, 2.7], [-1.05, 2.7]].map(([x, y]) => new THREE.Vector2(x, y)));
  const shell = mesh(slab(face, 0.1, 0.03).rotateX(Math.PI / 2), ink);
  tablet.add(shell);
  const page = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 2.44).translate(0, 1.35, 0.135), new THREE.MeshBasicMaterial({ color: '#ffffff' }));
  tablet.add(page);
  const head = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 0.36).translate(0, 2.39, 0.14), new THREE.MeshBasicMaterial({ color: '#1f6fe0' }));
  tablet.add(head);
  const rows = SPOTS.map((_, i) => {
    const y = 1.94 - i * 0.39, dot = new THREE.Mesh(new THREE.CircleGeometry(0.11, 20).translate(-0.7, y, 0.142), new THREE.MeshBasicMaterial({ color: '#d5dae3' }));
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.75 + noise(i, 3) * 0.4, 0.11).translate(-0.02, y, 0.142), new THREE.MeshBasicMaterial({ color: '#9aa3b5' }));
    tablet.add(dot, bar);
    return dot.material;
  });
  tablet.position.set(-3.75, 0.12, 2.75);
  tablet.rotation.set(-0.42, 0.28, 0, 'YXZ');
  group.add(tablet);

  // Live readings leaving the truck while it drives.
  const dots = new Crowd(new THREE.SphereGeometry(0.11, 12, 8), solid('#e2ff3d', { emissive: '#a8c000', emissiveIntensity: 0.5 }), 18);
  group.add(dots);

  let fault = 0, touched = false, speed = 0, way = 0, data = 0;
  const check = (s?: (typeof spots)[number]) => {
    if (!s || s.done) return;
    touched = true;
    tick();
    if (s.name === 'Headlight' && fault === 0) { fault = 1; return; }
    if (s.name === 'Headlight') fault = 2;
    s.done = true;
    s.t = 0;
  };
  const left = () => spots.filter((s) => !s.done);
  const again = () => { spots.forEach((s) => { s.done = false; s.t = 9; }); fault = 0; tick(); };
  const roof = peg(truck, 2.7, 3.35, 0);
  return {
    group,
    targets: spots.map((s) => s.g),
    tap(m) { check(spots.find((s) => s.g === m)); },
    can: (m) => !spots.find((s) => s.g === m)!.done,
    tags: [{
      label: () => (!left().length ? 'Again' : left()[0].name === 'Headlight' && fault === 1 ? 'Fix' : 'Check'),
      on: () => left()[0]?.g ?? roof, up: 0.42,
      press() { if (left().length) check(left()[0]); else { touched = true; again(); } },
    }],
    status: () => (!touched ? '' : fault === 1 ? 'Headlight out' : left().length ? `${5 - left().length} of 5 checked` : 'Inspection passed'),
    update({ p, dt, time }) {
      if (!touched) spots.forEach((s, i) => {
        const done = p > 0.6 + i * 0.07;
        if (done !== s.done) s.t = 0;
        s.done = done;
        if (s.name === 'Headlight') fault = done ? 2 : 0;
      });
      const going = !left().length;
      speed = chase(speed, going ? 1 : 0, 1.6, dt);
      way += speed * dt * 4.2;
      wheels.forEach((w) => { w.rotation.z = -way / 0.55; });
      truck.position.y = Math.sin(time * 17) * 0.018 * speed;
      dashes.forEach((d, i) => { d.position.x = ((((i * 1.9 - way) % 17.1) + 17.1) % 17.1) - 8.5; d.visible = Math.abs(d.position.x) < 7; });
      spots.forEach((s, i) => {
        s.t += dt;
        const out = s.name === 'Headlight' && fault === 1;
        s.r.visible = !s.done;
        s.r.material = out ? bad : mark;
        s.r.scale.setScalar(1 + 0.13 * Math.sin(time * 4 + i));
        s.c.visible = s.done && s.t < 1.6;
        s.c.scale.setScalar(1.5 * clamp(s.t * 7) * clamp((1.6 - s.t) * 4) || 0.001);
        rows[i].color.set(s.done ? '#57b877' : out ? '#e4502e' : '#d5dae3');
      });
      lamps.forEach((l, i) => { (l.material as THREE.MeshStandardMaterial).emissiveIntensity = i === 0 ? (fault === 2 ? 1 : 0) : 0.9; (l.material as THREE.MeshStandardMaterial).color.set(i === 0 && fault !== 2 ? '#6d6a78' : '#fff3a0'); });
      beam.material.opacity = chase(beam.material.opacity, fault === 2 ? 0.28 : 0, 6, dt);
      data += dt * speed;
      for (let i = 0; i < 18; i++) {
        const t = (data * 0.42 + i / 18) % 1;
        dots.put(i, -0.6 - t * 3.4 + noise(i, 2) * 1.6, 3.9 + t * 1.7 + Math.sin(t * 9 + i) * 0.16, -0.7 + noise(i, 5) * 0.9, speed * Math.sin(Math.PI * t));
      }
      dots.done();
      tank.rotation.x = 0;
    },
  };
}
