// Everyone in a company, and one bell. Ringing it sends a message out to all of them.
import * as THREE from 'three';
import { Crowd, box, clamp, mesh, noise, peg, solid, type Piece } from '../kit';
import { bell as ring } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 40, w: 5.9, h: 4.9, lift: 0.6, sun: [-55, 36],
  wide: { x: 0.43, y: 0, fw: 0.52, fh: 0.84 },
  tall: { x: 0, y: 0.25, fw: 0.96, fh: 0.62 },
};
const SPEED = 5.4;

export function build(): Piece {
  const group = new THREE.Group(), people: { x: number; z: number; far: number; turn: number }[] = [];
  [[2.05, 9], [3.15, 14], [4.25, 19], [5.35, 24]].forEach(([r, n], k) => {
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) * 0.5) / n) * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.92;
      people.push({ x, z, far: r + noise(i, k) * 0.15, turn: Math.atan2(-x, -z) });
    }
  });
  const N = people.length;
  const body = new THREE.LatheGeometry([[0, 0], [0.31, 0], [0.33, 0.06], [0.24, 0.5], [0.2, 0.72], [0.09, 0.82], [0, 0.82]].map(([x, y]) => new THREE.Vector2(x, y)), 20);
  const bodies = new Crowd(body, solid('#ffffff', { roughness: 0.6 }), N);
  const heads = new Crowd(new THREE.SphereGeometry(0.21, 20, 14), solid('#ffffff', { roughness: 0.6 }), N);
  // A message is a small speech bubble.
  const note = new THREE.Shape([[-0.27, -0.16], [-0.12, -0.16], [-0.2, -0.32], [0.04, -0.16], [0.27, -0.16], [0.27, 0.2], [-0.27, 0.2]].map(([x, y]) => new THREE.Vector2(x, y)));
  const notes = new Crowd(new THREE.ExtrudeGeometry(note, { depth: 0.07, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.02, bevelSegments: 2 }).translate(0, 0.12, 0).rotateX(-0.45), solid('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.25 }), N);
  const outfits = ['#ffffff', '#0f3d2e', '#e4502e', '#3b1c4e', '#ffa3c0'].map((c) => new THREE.Color(c));
  people.forEach((_, i) => { const c = outfits[Math.floor(noise(i, 7) * 5)]; bodies.setColorAt(i, c); heads.setColorAt(i, c); });
  group.add(bodies, heads, notes);

  // The bell hangs from a small frame.
  const stand = new THREE.Group(), ink = solid('#1a1023'), brass = solid('#ffc93c', { roughness: 0.32, metalness: 0.15 });
  for (const x of [-1.05, 1.05]) { const post = box(0.16, 2.6, 0.16, ink); post.position.x = x; stand.add(post); }
  const bar = box(2.3, 0.18, 0.2, ink), foot = box(2.6, 0.14, 1.3, ink);
  bar.position.y = 2.55;
  const swing = new THREE.Group();
  swing.position.y = 2.5;
  const shell = [[0.05, 0], [0.24, -0.04], [0.36, -0.2], [0.42, -0.6], [0.52, -1], [0.74, -1.28], [0.8, -1.4], [0.72, -1.4], [0.5, -1.08], [0.3, -0.5]];
  swing.add(mesh(new THREE.LatheGeometry([...shell].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 36), brass));
  const clapper = mesh(new THREE.SphereGeometry(0.17, 18, 12).translate(0, -1.42, 0), ink);
  swing.add(clapper);
  stand.add(bar, foot, swing);
  group.add(stand);

  const wave = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 90).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }));
  wave.position.y = 0.02;
  wave.renderOrder = -90;
  group.add(wave);

  const hello = new Map<number, number>();
  let since = 99, rang = false, met = false;
  const go = () => { since = 0; rang = true; ring(); };
  const all = Math.max(...people.map((q) => q.far)) / SPEED;
  return {
    group,
    targets: [stand, bodies, heads],
    tap(m, hit) { if (m === stand) go(); else if (hit.instanceId !== undefined) hello.set(hit.instanceId, 0); },
    tags: [{ label: 'Ring', on: peg(stand, 0, 2.75, 0), press: go }],
    status: () => (!rang || since > 7 ? '' : since < all ? 'Sending' : 'Delivered to everyone'),
    update({ dt, here, p }) {
      if (here && !met) { met = true; since = -0.6; }
      if (!met && p >= 1 && since > 50) since = 0.62; // caught mid ring for the small copy
      since += dt;
      const r = since * SPEED;
      wave.visible = since > 0 && r < 9;
      wave.scale.setScalar(Math.max(0.01, r));
      (wave.material as THREE.MeshBasicMaterial).opacity = clamp(1.6 - r / 4.2);
      swing.rotation.x = since < 0 ? 0 : Math.sin(since * 11) * 0.5 * Math.exp(-since * 1.5);
      clapper.rotation.x = since < 0 ? 0 : Math.sin(since * 11 - 0.9) * 0.3 * Math.exp(-since * 1.5);
      people.forEach((q, i) => {
        const t = since - q.far / SPEED;
        let up = t > 0 && t < 0.5 ? Math.sin((t / 0.5) * Math.PI) * 0.55 : 0;
        const wave = hello.get(i);
        if (wave !== undefined) { up = Math.max(up, Math.sin(wave * Math.PI) * 0.8); if (wave + dt * 2.4 > 1) hello.delete(i); else hello.set(i, wave + dt * 2.4); }
        bodies.put(i, q.x, up, q.z, 1, 1, 1, q.turn);
        heads.put(i, q.x, up + 0.98, q.z);
        const pop = t > 0 ? clamp(t * 6) * clamp((3.6 - t) * 3) : 0;
        notes.put(i, q.x + 0.17, up + 1.32 + Math.sin(t * 5) * 0.03, q.z, pop * (1 + 0.5 * Math.exp(-t * 7)));
      });
      bodies.done(); heads.done(); notes.done();
    },
  };
}
