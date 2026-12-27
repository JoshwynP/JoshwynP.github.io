// A small, playable piece of Sw1ft Shot: six targets and a clock.
import * as THREE from 'three';
import { clamp, mesh, peg, solid, type Piece } from '../kit';
import { pock } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 27, w: 6.2, h: 4.4, lift: 2.1, sun: [-128, 38],
  wide: { x: 0.44, y: 0, fw: 0.54, fh: 0.82 },
  title: { wide: { x: -0.925, y: 0.02, w: 0.82 }, tall: { x: -0.9, y: -0.2, w: 1.5 } },
  tall: { x: 0, y: 0.27, fw: 0.96, fh: 0.62 },
};

export function build(): Piece {
  const group = new THREE.Group();
  const rings: [number, string][] = [[1, '#ffffff'], [0.8, '#2f7fe0'], [0.58, '#e4502e'], [0.34, '#ffd23f']];
  const post = solid('#8d6b52');
  const layout = [[-4.6, 2.5, -1.4, 0.95], [-2.3, 1.5, 1.3, 0.8], [-0.7, 3.4, -2.6, 1.05], [1.4, 1.7, 0.6, 0.85], [3.1, 3.1, -1.9, 0.95], [4.5, 1.8, 1.2, 0.8]];
  const targets: THREE.Mesh[] = [];
  const state = layout.map(() => ({ down: 0, goal: 0 }));
  const hinges: THREE.Group[] = [];
  layout.forEach(([x, y, z, r], i) => {
    const pole = mesh(new THREE.CylinderGeometry(0.07, 0.09, y - r * 0.8, 10).translate(0, (y - r * 0.8) / 2, 0), post);
    pole.position.set(x, 0, z - 0.14);
    const hinge = new THREE.Group();
    hinge.position.set(x, y - r * 0.8, z);
    const disc = mesh(new THREE.CylinderGeometry(r, r, 0.16, 48).rotateX(Math.PI / 2).translate(0, r * 0.8, 0), solid('#c9a27c'));
    disc.userData.i = i;
    rings.forEach(([s, c], k) => {
      const ring = new THREE.Mesh(new THREE.CircleGeometry(r * s, 48).translate(0, r * 0.8, 0.085 + k * 0.004), solid(c));
      ring.receiveShadow = true;
      disc.add(ring);
    });
    hinge.add(disc);
    hinges.push(hinge);
    targets.push(disc);
    group.add(pole, hinge);
  });

  // Glowing platforms and beams, like the tunnel level in the full game.
  const neon = new THREE.LineBasicMaterial({ color: '#35ff74' }), beam = new THREE.MeshBasicMaterial({ color: '#ff8a1f' });
  const slabs: THREE.Group[] = [];
  [[-3.4, 0.7, -6.4, 3.4], [2.6, 1.5, -8.2, 4.4]].forEach(([x, y, z, w]) => {
    const slab = new THREE.Group(), D = 2.2, dots: number[] = [];
    slab.add(mesh(new THREE.BoxGeometry(w, 0.14, D), solid('#0a4a24')));
    for (let k = 0; k <= 8; k++) { const u = (k / 8 - 0.5) * w; dots.push(u, 0.08, -D / 2, u, 0.08, D / 2); }
    for (let k = 0; k <= 4; k++) { const v = (k / 4 - 0.5) * D; dots.push(-w / 2, 0.08, v, w / 2, 0.08, v); }
    slab.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(dots, 3)), neon));
    slab.position.set(x, y, z);
    slab.userData.y = y;
    slabs.push(slab);
    group.add(slab);
  });
  const rail = mesh(new THREE.BoxGeometry(0.13, 0.13, 6.5), beam);
  rail.position.set(6.7, 0.1, -1.4);
  group.add(rail);

  const left = () => state.filter((s) => !s.goal).length;
  const read = () => { try { return Number(localStorage.getItem('best')) || 0; } catch { return 0; } };
  // Real time rather than frame time, so a slow computer doesn't get longer. It pauses while the scene is asleep.
  let clock = 1, before = 0;
  const now = () => clock, sky = peg(group, layout[2][0], layout[2][1] + 1.15, layout[2][2]);
  let playing = false, begun = 0, took = 0, best = 0, up = 9;
  return {
    group,
    targets,
    busy: () => playing,
    can: (m) => !state[m.userData.i as number].goal,
    // Targets can be shot down any time. After pressing Play, the clock starts with the first hit.
    tap(m) {
      const s = state[m.userData.i as number];
      if (!s || s.goal) return;
      s.goal = 1;
      pock();
      if (playing && !begun) begun = now();
      if (left()) return;
      if (playing) {
        took = now() - begun;
        best = read();
        if (!best || took < best) try { localStorage.setItem('best', took.toFixed(2)); } catch { /* private window */ }
        playing = false;
      }
      up = -1.4;
    },
    stop() { playing = false; took = 0; },
    tags: [{ label: () => (playing ? '' : took ? 'Again' : 'Play'), on: sky, press() { playing = true; begun = took = 0; up = 9; state.forEach((s) => { s.goal = 0; }); } }],
    status: () => (playing ? `${(begun ? now() - begun : 0).toFixed(1)} s, ${left()} left` : !took ? '' : `${took.toFixed(2)} s. ${!best || took < best ? 'New best' : `Best ${best.toFixed(2)} s`}`),
    update({ dt, time, here }) {
      const t = performance.now() / 1000;
      if (t - before < 0.5) clock += t - before;
      before = t;
      if (!here && (playing || left() < state.length)) { playing = false; state.forEach((s) => { s.goal = 0; }); }
      // Stand them back up a moment after the last one falls.
      if (up < 0 && (up += dt) >= 0) { state.forEach((s) => { s.goal = 0; }); up = 9; }
      slabs.forEach((g, i) => { g.position.y = g.userData.y + Math.sin(time * 0.9 + i * 2) * 0.25; });
      state.forEach((s, i) => {
        s.down = clamp(s.down + Math.sign(s.goal - s.down) * Math.min(dt * 5, Math.abs(s.goal - s.down)));
        hinges[i].rotation.x = -s.down * 1.65;
      });
    },
  };
}
