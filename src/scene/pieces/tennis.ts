// A rally across the net. The rackets play each other until the visitor presses Play and takes the near one.
import * as THREE from 'three';
import { box, chase, clamp, flat, mesh, mix, noise, paint, peg, solid, type Piece } from '../kit';
import { pock } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 30, w: 5.8, h: 4.5, lift: 0.4, sun: [-56, 40],
  wide: { x: 0.42, y: 0, fw: 0.55, fh: 0.84 },
  tall: { x: 0, y: 0.26, fw: 0.95, fh: 0.62 },
};
const NEAR = 3.6, FAR = -5.4, NET = -1.2, REACH = 3.7, HIT = 1.15;

function racket(colour: string) {
  const g = new THREE.Group(), frame = solid(colour, { roughness: 0.4 }), grip = solid('#1a1023'), string = new THREE.LineBasicMaterial({ color: '#ffffff' });
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * Math.PI * 2; return new THREE.Vector3(Math.cos(a) * 0.66, 1.5 + Math.sin(a) * 0.84, 0); }), true);
  g.add(mesh(new THREE.TubeGeometry(loop, 60, 0.075, 10, true), frame));
  const lines: number[] = [];
  for (let i = -5; i <= 5; i++) { const x = i * 0.11, y = 0.84 * Math.sqrt(1 - (x / 0.66) ** 2); lines.push(x, 1.5 - y, 0, x, 1.5 + y, 0); }
  for (let i = -6; i <= 6; i++) { const y = i * 0.12, x = 0.66 * Math.sqrt(1 - (y / 0.84) ** 2); lines.push(-x, 1.5 + y, 0, x, 1.5 + y, 0); }
  g.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(lines, 3)), string));
  for (const s of [1, -1]) {
    const arm = mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.62, 10), frame);
    arm.position.set(0.17 * s, 0.5, 0);
    arm.rotation.z = -0.52 * s;
    g.add(arm);
  }
  g.add(mesh(new THREE.CylinderGeometry(0.095, 0.11, 1.05, 14).translate(0, -0.25, 0), grip));
  return g;
}

export function build(): Piece {
  const group = new THREE.Group();
  for (const [w, d, x, z] of [[9.6, 0.1, 0, NEAR + 0.5], [9.6, 0.1, 0, FAR - 0.3], [0.1, NEAR - FAR + 0.9, -4.8, (NEAR + FAR) / 2 + 0.1], [0.1, NEAR - FAR + 0.9, 4.8, (NEAR + FAR) / 2 + 0.1], [9.6, 0.08, 0, 1.7], [9.6, 0.08, 0, -3.9], [0.08, 5.6, 0, -1.1]]) group.add(paint(flat(w, d, x, z), '#ffffff', 3));

  // The net: posts, a white tape along the top and a mesh of thin lines.
  const ink = solid('#1a1023'), tape = solid('#ffffff');
  for (const x of [-5.3, 5.3]) { const post = box(0.13, 1.15, 0.13, ink); post.position.set(x, 0, NET); group.add(post); }
  group.add(mesh(new THREE.BoxGeometry(10.6, 0.13, 0.07).translate(0, 1.02, NET), tape));
  const threads: number[] = [];
  for (let x = -5.3; x <= 5.31; x += 0.2) threads.push(x, 0.04, NET, x, 1, NET);
  for (let y = 0.1; y < 1; y += 0.18) threads.push(-5.3, y, NET, 5.3, y, NET);
  group.add(new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(threads, 3)), new THREE.LineBasicMaterial({ color: '#1a1023', transparent: true, opacity: 0.55 })));

  const mine = racket('#e4502e'), theirs = racket('#3b1c4e');
  group.add(mine, theirs);

  const ball = new THREE.Vector3(0, HIT, FAR);
  const from = new THREE.Vector3(0, HIT, FAR), to = new THREE.Vector3(1.4, HIT, NEAR);
  let t = 0, long = 1.35, inbound = true, count = 0, best = 0, last = -1, playing = false, way = 0, aim = 0, mineX = 0, theirX = 0, swing = 0, reply = 0, rest = 0, shots = 0;
  const read = () => { try { return Number(localStorage.getItem('rally')) || 0; } catch { return 0; } };
  const shoot = (z: number, x: number) => {
    from.copy(ball); from.y = HIT;
    to.set(x, HIT, z);
    t = 0; inbound = z === NEAR; shots++;
    long = playing ? Math.max(0.72, 1.4 - count * 0.045) : 1.35;
  };
  const finish = (missed: boolean) => {
    playing = false;
    way = 0;
    last = count || missed ? count : -1;
    best = read();
    if (count > best) try { localStorage.setItem('rally', String(count)); } catch { /* private window */ }
  };
  const start = () => { if (playing) return finish(false); playing = true; count = 0; last = -1; aim = mineX; rest = 0; ball.set(0, HIT, FAR); shoot(NEAR, 0.8); long = 1.7; };
  const middle = peg(group, 0, 1.1, NET), post = peg(group, 5.3, 1.15, NET);
  const somewhere = () => clamp(from.x + (noise(shots, 3) - 0.5) * 8, -REACH, REACH);
  return {
    group,
    ball,
    busy: () => playing,
    // The racket goes under the pointer: where its line of sight crosses the baseline.
    aim(ray, origin) {
      const d = ray.direction.z ? (origin.z + NEAR - ray.origin.z) / ray.direction.z : -1;
      if (d > 0) aim = clamp(ray.origin.x + ray.direction.x * d - origin.x, -REACH - 0.8, REACH + 0.8);
    },
    nudge(to) { way = to; },
    stop() { if (playing) finish(false); },
    tags: [{ label: () => (playing ? 'Stop' : last < 0 ? 'Play' : 'Again'), on: () => (playing ? post : middle), press: start }],
    status: () => (playing ? `${count}` : last < 0 ? '' : !last ? 'Missed' : `${last} in a row. ${last > best ? 'New best' : `Best ${best}`}`),
    update({ dt, here, time }) {
      if (!here && playing) finish(false);
      if (way) aim = clamp(aim + way * 9 * dt, -REACH - 0.8, REACH + 0.8);
      if (rest > 0) {
        // The ball got past. Let it run out, then go back to the usual rally.
        rest -= dt;
        ball.z += dt * 5;
        ball.y = Math.max(0, ball.y - dt * 1.2);
        if (rest <= 0) { ball.set(0, HIT, FAR); shoot(NEAR, -1); }
      } else {
        t += dt / long;
        // Up over the net, down to a bounce, then up again to the other racket.
        const land = 0.66, z = mix(from.z, to.z, t), x = mix(from.x, to.x, t);
        const y = t < land ? mix(from.y, 0, t / land) + 4 * 1.55 * (t / land) * (1 - t / land) : mix(0, HIT, (t - land) / (1 - land)) + 4 * 0.3 * ((t - land) / (1 - land)) * (1 - (t - land) / (1 - land));
        ball.set(x, Math.max(0, y), z);
        if (t >= 1) {
          if (inbound) {
            if (playing && Math.abs(mineX - to.x) > 1.1) {
              finish(true);
              rest = 1.3;
            } else {
              if (playing) { count++; pock(); }
              swing = 1;
              shoot(FAR, somewhere());
            }
          } else { if (playing) pock(); reply = 1; shoot(NEAR, somewhere()); }
        }
      }
      const goal = playing ? aim : rest > 0 ? mineX : inbound ? to.x : 0;
      mineX = chase(mineX, goal, playing ? 22 : 4.5, dt);
      theirX = chase(theirX, inbound ? 0 : to.x, 5, dt);
      swing = Math.max(0, swing - dt * 3.4);
      reply = Math.max(0, reply - dt * 3.4);
      // The rackets lean, so their heads sit to one side of the handles.
      mine.position.set(mineX + 0.36, 0.55 + Math.sin(time * 3) * 0.04 - 0.35, NEAR + 0.35 - Math.sin(swing * Math.PI) * 0.7);
      mine.rotation.set(-0.15 - Math.sin(swing * Math.PI) * 0.75, 0, 0.24);
      theirs.position.set(theirX - 0.36, 0.2, FAR - 0.3 + Math.sin(reply * Math.PI) * 0.7);
      theirs.rotation.set(0.15 + Math.sin(reply * Math.PI) * 0.75, 0, -0.24);
    },
  };
}
