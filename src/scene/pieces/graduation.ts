// Graduation caps. They go up when somebody throws them, with confetti.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Crowd, clamp, mesh, noise, solid, peg, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 28, w: 4.9, h: 3.9, lift: 1.7, sun: [-108, 50],
  wide: { x: 0.42, y: 0, fw: 0.52, fh: 0.8 },
  tall: { x: 0, y: 0.26, fw: 0.9, fh: 0.6 },
};
function cap(colour: string, tassel: string) {
  const g = new THREE.Group(), cloth = solid(colour, { roughness: 0.8 }), thread = solid(tassel);
  g.add(mesh(new THREE.CylinderGeometry(0.98, 0.9, 0.7, 40, 1, true).translate(0, 0.35, 0), solid(colour, { side: THREE.DoubleSide, roughness: 0.8 })));
  const top = mesh(new RoundedBoxGeometry(2.9, 0.11, 2.9, 2, 0.04), cloth);
  top.position.y = 0.76;
  top.rotation.y = Math.PI / 4;
  const button = mesh(new THREE.SphereGeometry(0.11, 14, 10), thread);
  button.position.y = 0.85;
  const cord = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.86, 0], [0.7, 0.86, 0.35], [1.42, 0.84, 0.72], [1.55, 0.6, 0.8], [1.55, 0.28, 0.8]].map(([x, y, z]) => new THREE.Vector3(x, y, z))), 30, 0.035, 8), thread);
  const tail = mesh(new THREE.CylinderGeometry(0.06, 0.13, 0.5, 12).translate(1.55, 0.08, 0.8), thread);
  g.add(top, button, cord, tail);
  return g;
}
export function build(): Piece {
  const group = new THREE.Group();
  const spots: [number, number, number, number, string, string][] = [
    [0.2, 0.2, 1.45, 0.3, '#1a1023', '#e2ff3d'], [-3, 1.1, 0.78, 1.2, '#3b1c4e', '#ffa3c0'], [3.4, 1.5, 0.82, -0.5, '#e4502e', '#ffffff'], [-2.4, -2.5, 0.8, 2.1, '#0f3d2e', '#ffc93c'], [2.9, -2.3, 0.8, 0.9, '#1a1023', '#8cc0ff'],
  ];
  const caps = spots.map(([x, z, s, turn, a, b], i) => {
    const g = cap(a, b);
    g.scale.setScalar(s);
    g.position.set(x, 0, z);
    g.rotation.y = turn;
    group.add(g);
    return { g, x, z, turn, t: 9, wait: i * 0.07, high: 3.3 - i * 0.25 };
  });
  const N = 140, bits = new Crowd(new THREE.BoxGeometry(0.2, 0.02, 0.13), solid('#ffffff'), N), colours = ['#ffffff', '#e2ff3d', '#ffa3c0', '#e4502e', '#8cc0ff'].map((c) => new THREE.Color(c));
  for (let i = 0; i < N; i++) { bits.setColorAt(i, colours[i % 5]); bits.put(i, 0, -5, 0, 0); }
  bits.done();
  group.add(bits);
  let fall = 99;
  // A cap that's still in the air finishes its throw first.
  const up = (k = -1) => { caps.forEach((c, i) => { if ((k < 0 || k === i) && c.t >= 1) c.t = k < 0 ? -c.wait : 0; }); if (k < 1 && fall > 2) fall = 0; tick(); };
  return {
    group,
    targets: caps.map((c) => c.g),
    tap(m) { up(caps.findIndex((c) => c.g === m)); },
    tags: [{ label: 'Throw', on: peg(group, 0.2, 1.75, 0.2), press: () => up() }],
    update({ dt }) {
      fall += dt;
      for (const c of caps) {
        c.t += dt / 1.9;
        const t = clamp(c.t), high = 4 * c.high * t * (1 - t);
        c.g.position.y = high;
        c.g.rotation.set(Math.sin(t * Math.PI * 2) * 0.7 * Math.sin(Math.PI * t), c.turn + t * Math.PI * 2, Math.sin(t * Math.PI * 3) * 0.35 * Math.sin(Math.PI * t));
      }
      if (fall < 6) {
        for (let i = 0; i < N; i++) {
          const t = fall - 0.15 - noise(i, 1) * 0.3, a = noise(i, 2) * Math.PI * 2, r = (1 - Math.exp(-t * 2.2)) * (1 + noise(i, 3) * 4.4);
          const y = Math.max(0.02, 1 + (1 - Math.exp(-t * 3)) * (3 + noise(i, 4) * 3.2) - Math.max(0, t - 0.25) * (1.1 + noise(i, 5) * 0.7));
          bits.put(i, Math.cos(a) * r, y, Math.sin(a) * r * 0.8, t > 0 ? clamp((6 - fall) * 1.5) : 0, 1, 1, a + (y > 0.03 ? t * 6 : 0));
        }
        bits.done();
      }
    },
  };
}
