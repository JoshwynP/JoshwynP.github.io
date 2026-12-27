// Everyone in a company, and one bell. Ringing it sends a message out to all of them.
import * as THREE from 'three';
import { Crowd, box, clamp, mesh, noise, solid, type Piece } from '../kit';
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
  const notes = new Crowd(new THREE.SphereGeometry(0.17, 16, 12), solid('#e2ff3d', { emissive: '#8a9a10', emissiveIntensity: 0.5 }), N);
  const outfits = ['#ffffff', '#0f3d2e', '#e4502e', '#3b1c4e', '#ffa3c0'].map((c) => new THREE.Color(c));
  people.forEach((_, i) => { const c = outfits[Math.floor(noise(i, 7) * 5)]; bodies.setColorAt(i, c); heads.setColorAt(i, c); });
  group.add(bodies, heads, notes);

  // The bell hangs from a small frame.
  const stand = new THREE.Group(), ink = solid('#1a1023'), brass = solid('#ffc93c', { roughness: 0.32, metalness: 0.15 });
  for (const x of [-0.95, 0.95]) { const post = box(0.16, 2.6, 0.16, ink); post.position.x = x; stand.add(post); }
  const bar = box(2.1, 0.18, 0.2, ink), foot = box(2.4, 0.14, 1.3, ink);
  bar.position.y = 2.55;
  const swing = new THREE.Group();
  swing.position.y = 2.5;
  const shell = [[0.05, 0], [0.24, -0.04], [0.36, -0.2], [0.42, -0.6], [0.52, -1], [0.74, -1.28], [0.8, -1.4], [0.72, -1.4], [0.5, -1.08], [0.3, -0.5]];
  swing.add(mesh(new THREE.LatheGeometry(shell.map(([x, y]) => new THREE.Vector2(x, y)), 36), brass));
  const clapper = mesh(new THREE.SphereGeometry(0.17, 18, 12).translate(0, -1.42, 0), ink);
  swing.add(clapper);
  stand.add(bar, foot, swing);
  group.add(stand);

  const wave = new THREE.Mesh(new THREE.RingGeometry(0.965, 1, 90).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#e2ff3d', transparent: true, depthWrite: false }));
  wave.position.y = 0.02;
  wave.renderOrder = -90;
  group.add(wave);

  const hello = new Map<number, number>();
  let since = 99, rang = 0, met = false;
  const go = (loud = true) => { since = 0; if (loud) { rang++; ring(); } };
  const reached = () => people.filter((q) => since * SPEED > q.far).length;
  return {
    group,
    targets: [stand, bodies, heads],
    tap(m, hit) { if (m === stand) go(); else if (hit.instanceId !== undefined) hello.set(hit.instanceId, 0); },
    press() { go(); },
    status: () => (!rang ? '' : reached() < N ? `Delivered to ${reached()} of ${N}` : `Delivered to all ${N} people`),
    update({ dt, here, p }) {
      if (here && !met) { met = true; since = -0.6; }
      if (p >= 1 && !here && since > 50) since = 0.62; // caught mid ring for the small copy
      since += dt;
      const r = since * SPEED;
      wave.visible = since > 0 && r < 9;
      wave.scale.setScalar(Math.max(0.01, r));
      (wave.material as THREE.MeshBasicMaterial).opacity = clamp(1.6 - r / 4.2);
      swing.rotation.z = since < 0 ? 0 : Math.sin(since * 11) * 0.5 * Math.exp(-since * 1.5);
      clapper.rotation.z = since < 0 ? 0 : Math.sin(since * 11 - 0.9) * 0.3 * Math.exp(-since * 1.5);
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
