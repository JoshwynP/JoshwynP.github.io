// A Canada goose and three goslings. The goose goes after the ball, and the goslings go after the goose.
import * as THREE from 'three';
import { chase, clamp, mesh, solid, type Piece } from '../kit';
import { honk } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 27, w: 5, h: 3.7, lift: 1.5, sun: [-66, 50],
  wide: { x: 0.4, y: 0, fw: 0.54, fh: 0.8 },
  tall: { x: 0, y: 0.26, fw: 0.9, fh: 0.6 },
  ball: { wide: [-0.02, -0.55], tall: [0.7, 0.12] },
};

interface Bird { g: THREE.Group; neck: THREE.Group; wings: THREE.Group[]; legs: THREE.Group[]; step: number }

function goose(young: boolean): Bird {
  const g = new THREE.Group();
  const coat = solid(young ? '#d8b93c' : '#8b7359'), dark = solid(young ? '#a58a2c' : '#5f4c3b'), chest = solid(young ? '#f0dc7a' : '#dccdb8'), black = solid(young ? '#c9a935' : '#17151a'), white = solid(young ? '#f0dc7a' : '#ffffff'), bill = solid('#17151a'), web = solid(young ? '#6b5a2a' : '#26222a');
  const ball = (parent: THREE.Object3D, r: number, s: number[], at: number[], m: THREE.Material, turn = 0) => {
    const o = mesh(new THREE.SphereGeometry(r, 26, 18), m);
    o.scale.set(s[0], s[1], s[2]); o.position.set(at[0], at[1], at[2]); o.rotation.z = turn;
    parent.add(o);
    return o;
  };
  ball(g, 1, [1.42, 0.86, 0.88], [0, 1.55, 0], coat, 0.1);
  ball(g, 0.8, [1.05, 0.92, 0.95], [0.72, 1.62, 0], chest, 0.3);
  ball(g, 0.52, [1.25, 0.66, 0.92], [-1.12, 1.5, 0], white, -0.2);
  const tail = mesh(new THREE.ConeGeometry(0.42, 1, 18).scale(1, 1, 0.5).rotateX(Math.PI / 2).rotateY(0).rotateZ(Math.PI / 2 + 0.12), black);
  tail.position.set(-1.62, 1.66, 0);
  g.add(tail);

  const neck = new THREE.Group();
  neck.position.set(1.12, 1.95, 0);
  const bend = new THREE.CatmullRomCurve3([[-0.12, -0.35, 0], [0.12, 0.1, 0], [0.2, 0.75, 0], [0.1, 1.3, 0], [0.24, 1.62, 0]].map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const tube = new THREE.TubeGeometry(bend, 28, 0.25, 16), pos = tube.attributes.position;
  // Thicker where it meets the body.
  for (let i = 0; i < pos.count; i++) { const t = Math.floor(i / 17) / 28, q = bend.getPoint(t), k = 1.5 - 0.6 * t; pos.setXYZ(i, q.x + (pos.getX(i) - q.x) * k, q.y + (pos.getY(i) - q.y) * k, q.z + (pos.getZ(i) - q.z) * k); }
  tube.computeVertexNormals();
  neck.add(mesh(tube, black));
  ball(neck, 0.34, [1.2, 0.95, 0.88], [0.34, 1.68, 0], black);
  for (const z of [0.2, -0.2]) { ball(neck, 0.21, [0.85, 1.15, 0.62], [0.26, 1.6, z], white, 0.25); ball(neck, 0.045, [1, 1, 1], [0.52, 1.79, z * 1.22], solid(young ? '#17151a' : '#ffffff')); }
  const beak = mesh(new THREE.ConeGeometry(0.16, 0.46, 14).scale(1, 1, 0.8).rotateZ(-Math.PI / 2), bill);
  beak.position.set(0.86, 1.63, 0);
  neck.add(beak);
  g.add(neck);

  const wings = [1, -1].map((s) => {
    const w = new THREE.Group();
    w.position.set(0.45, 1.95, 0.62 * s);
    ball(w, 1, [1.18, 0.5, 0.16], [-0.72, -0.18, 0.13 * s], dark, 0.12);
    ball(w, 0.7, [1.1, 0.3, 0.14], [-1.35, -0.1, 0.12 * s], black, 0.1);
    g.add(w);
    return w;
  });
  const legs = [1, -1].map((s) => {
    const l = new THREE.Group();
    l.position.set(0.05, 0.95, 0.36 * s);
    l.add(mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.95, 10).translate(0, -0.45, 0), web));
    const foot = new THREE.Shape([[0, -0.08], [0.55, -0.3], [0.62, 0], [0.55, 0.3], [0, 0.08]].map(([x, y]) => new THREE.Vector2(x, y)));
    l.add(mesh(new THREE.ExtrudeGeometry(foot, { depth: 0.07, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(-0.1, -0.94, 0), web));
    g.add(l);
    return l;
  });
  return { g, neck, wings, legs, step: 0 };
}

export function build(): Piece {
  const group = new THREE.Group();
  const big = goose(false), small = [0, 1, 2].map(() => goose(true));
  big.g.position.set(0.9, 0, 0.2);
  big.g.rotation.y = 0;
  small.forEach((b, i) => { b.g.scale.setScalar(0.36); b.g.position.set(-1.6 - i * 1.15, 0, 0.7 + (i % 2) * 0.5); });
  group.add(big.g, ...small.map((b) => b.g));

  const to = new THREE.Vector3(), way = new THREE.Vector3();
  /** Walks a bird towards a spot, stopping a little short. Returns how far is left. */
  const walk = (b: Bird, goal: THREE.Vector3, stop: number, top: number, dt: number) => {
    way.subVectors(goal, b.g.position).setY(0);
    const far = way.length(), speed = clamp((far - stop) * 1.6) * top;
    if (speed > 0.02) {
      const want = Math.atan2(-way.z, way.x), off = Math.atan2(Math.sin(want - b.g.rotation.y), Math.cos(want - b.g.rotation.y));
      b.g.rotation.y += off * (1 - Math.exp(-dt * 5));
      b.g.position.addScaledVector(way.normalize(), speed * dt);
      b.step += (dt * speed * 3.4) / b.g.scale.x ** 0.6;
    }
    const s = clamp(speed / 0.6);
    b.legs[0].rotation.z = Math.sin(b.step) * 0.55 * s;
    b.legs[1].rotation.z = -Math.sin(b.step) * 0.55 * s;
    b.g.rotation.x = Math.sin(b.step) * 0.07 * s;
    b.g.position.y = Math.abs(Math.sin(b.step)) * 0.07 * s * b.g.scale.x;
    return far - stop;
  };
  // Keeps two birds from standing in the same place.
  const apart = (a: THREE.Vector3, b: THREE.Vector3, far: number, share: number) => {
    const d = Math.hypot(b.x - a.x, b.z - a.z) || 0.01, push = Math.max(0, far - d) / d;
    a.x -= (b.x - a.x) * push * share; a.z -= (b.z - a.z) * push * share;
    b.x += (b.x - a.x) * push * (1 - share); b.z += (b.z - a.z) * push * (1 - share);
  };
  let mad = 0, seen = 0, after = false, since = 0;
  const shout = () => { mad = 1; honk(); };
  return {
    group,
    serve: true,
    yard: [-6, 6.5, -5, 4.5],
    targets: [big.g, ...small.map((b) => b.g)],
    tap() { shout(); },
    tags: [{ label: 'Honk', on: big.g, up: 3.75, press: shout }],
    update({ dt, time, here, spot, hits }) {
      // It only cares about the ball once somebody has hit it, and it honks once when it gets there.
      if (!here) { after = false; seen = 0; }
      since += dt;
      if (hits > seen) { seen = hits; after = true; since = 0; }
      const near = Math.hypot(spot.x - big.g.position.x, spot.z - big.g.position.z);
      if (here && seen) to.copy(spot).setY(0); else to.copy(big.g.position);
      const left = walk(big, to, 2.1, 2.9, dt);
      if (here && seen && near < 2) {
        // Too close: turn to look at it and back away.
        way.subVectors(to, big.g.position).setY(0).normalize();
        const want = Math.atan2(-way.z, way.x), off = Math.atan2(Math.sin(want - big.g.rotation.y), Math.cos(want - big.g.rotation.y));
        big.g.rotation.y += off * (1 - Math.exp(-dt * 6));
        big.g.position.addScaledVector(way, -Math.min(2 - near, 1) * 2 * dt);
      }
      if (after && left < 0.15 && since > 1.45) { after = false; shout(); }
      small.forEach((b, i) => walk(b, i ? small[i - 1].g.position : big.g.position, i ? 1.45 : 2.5, 3.5, dt));
      small.forEach((b, i) => { apart(big.g.position, b.g.position, 1.7, 0); small.slice(i + 1).forEach((c) => apart(b.g.position, c.g.position, 1.2, 0.5)); });

      mad = Math.max(0, mad - dt * 0.9);
      const flap = Math.sin(time * 26) * clamp(mad * 2);
      big.wings.forEach((w, i) => { w.rotation.x = (i ? 1 : -1) * (clamp(mad * 3) * 0.95 + flap * 0.4); });
      const calm = 1 - clamp(mad * 3);
      big.neck.rotation.z = chase(big.neck.rotation.z, mad > 0 ? -0.5 : 0.05 * Math.sin(time * 1.1) - (seen && left < 0.1 ? 0.1 : 0), 10, dt);
      big.neck.rotation.y = calm * Math.sin(time * 0.7) * 0.45;
      small.forEach((b, i) => { b.neck.rotation.y = Math.sin(time * 1.4 + i * 2) * 0.5; });
    },
  };
}
