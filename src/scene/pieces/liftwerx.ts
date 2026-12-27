// A wind turbine and the crane that goes on top of it. The parts wait on the ground until someone puts them up.
import * as THREE from 'three';
import { box, chase, clamp, cutout, ease, mesh, mix, peg, solid, type Assets, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 24, w: 5.6, h: 6.5, lift: 5.2, sun: [-122, 43],
  wide: { x: 0.42, y: -0.02, fw: 0.56, fh: 0.76 },
  tall: { x: 0.02, y: 0.3, fw: 0.96, fh: 0.66 },
};

export function blade(L: number) {
  // Stations from root to tip: distance, chord, thickness, twist.
  const st = [[0, 0.3, 0.3, 0], [0.08, 0.34, 0.28, 0.2], [0.22, 0.68, 0.16, 0.35], [0.5, 0.46, 0.09, 0.18], [0.8, 0.28, 0.05, 0.06], [0.97, 0.13, 0.03, 0], [1, 0.03, 0.01, 0]];
  const N = 16, pos: number[] = [], idx: number[] = [];
  st.forEach(([t, c, h, w]) => {
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, x = Math.cos(a) * c * 0.5 - (t > 0.1 ? c * 0.18 : 0), z = Math.sin(a) * h * 0.5 * (1 - 0.45 * Math.max(0, -Math.cos(a)));
      pos.push(x * Math.cos(w) - z * Math.sin(w), t * L, x * Math.sin(w) + z * Math.cos(w));
    }
  });
  for (let s = 0; s < st.length - 1; s++) for (let i = 0; i < N; i++) {
    const a = s * N + i, b = s * N + ((i + 1) % N);
    idx.push(a, a + N, b, b, a + N, b + N);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

interface Part { top: THREE.Object3D; m: THREE.Group; ghost: THREE.Group; ground: THREE.Vector3; lie: THREE.Euler; t: number; up: boolean }

export function build(assets: Assets): Piece {
  const group = new THREE.Group(), H = 7.2;
  const white = solid('#ffffff', { side: THREE.DoubleSide, roughness: 0.5 }), green = solid('#0f8f43'), black = solid('#1c1c22');
  const wire = new THREE.LineBasicMaterial({ color: '#ffffff' });
  const lit = solid('#e2ff3d', { emissive: '#a8c000', emissiveIntensity: 0.35 });

  group.add(mesh(new THREE.CylinderGeometry(0.34, 0.6, H, 28).translate(0, H / 2, 0), white), box(1.8, 0.16, 1.8, white));
  const head = new THREE.Group();
  head.position.y = H;
  head.rotation.y = 0.42;
  group.add(head);
  const side = new THREE.Shape([[-0.62, 0], [0.62, 0], [0.68, 0.85], [0.52, 1.08], [-0.52, 1.08], [-0.68, 0.85]].map(([x, y]) => new THREE.Vector2(x, y)));
  head.add(mesh(new THREE.ExtrudeGeometry(side, { depth: 4.2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, -0.1, -3.2), white));

  const rotor = new THREE.Group();
  rotor.position.set(0, 0.42, 1.4);
  head.add(rotor);
  rotor.add(mesh(new THREE.SphereGeometry(0.46, 24, 16).scale(1, 1, 1.15), white));
  const geo = blade(3.9);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group(), b = mesh(geo, white);
    arm.rotation.z = (i * Math.PI * 2) / 3;
    b.position.y = 0.28;
    arm.add(b);
    rotor.add(arm);
  }

  // The crane, in the order it goes together. Each part has a white outline marking its place.
  const crane = new THREE.Group();
  crane.position.set(0, 1.02, -1.75);
  crane.rotation.y = 1.75;
  head.add(crane);
  const shapes: [string, [THREE.BufferGeometry, THREE.Material][], [number, number, number], [number, number, number]][] = [
    ['base', [[new THREE.BoxGeometry(1.35, 0.36, 1.5).translate(0, 0.18, 0), green], [new THREE.CylinderGeometry(0.5, 0.5, 0.12, 26).translate(0, 0.42, 0), black]], [-3.5, 0.1, 1.5], [0, 0.4, 0]],
    ['mast', [[new THREE.CylinderGeometry(0.34, 0.4, 1.35, 24).translate(0, 1.15, 0), black], [new THREE.CylinderGeometry(0.44, 0.44, 0.2, 24).translate(0, 1.85, 0), green]], [-1.9, -0.45, 2.5], [0, 0, 0]],
    ['winch', [[new THREE.BoxGeometry(0.95, 0.5, 0.95).translate(0, 2.2, -0.35), green], [new THREE.CylinderGeometry(0.36, 0.36, 0.7, 24).rotateZ(Math.PI / 2).translate(0, 2.65, -0.6), black]], [1.7, -1.9, 2.6], [0, -0.5, 0]],
    ['boom', [[new THREE.BoxGeometry(0.34, 0.4, 3.9).translate(0, 2.25, 1.9), black], [new THREE.BoxGeometry(0.42, 0.5, 0.5).translate(0, 2.25, 3.8), green]], [2.9, -2, 0.7], [0, 0.9, 0]],
  ];
  const parts: Part[] = shapes.map(([, bits, at, turn]) => {
    const m = new THREE.Group(), ghost = new THREE.Group();
    for (const [g, mat] of bits) { m.add(mesh(g, mat)); ghost.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 24), wire)); }
    m.children.forEach((c) => { c.userData.own = (c as THREE.Mesh).material; });
    crane.add(ghost);
    const b = new THREE.Box3().setFromObject(m), mid = b.getCenter(new THREE.Vector3()), top = peg(m, mid.x, b.max.y + 0.15, mid.z);
    group.add(m);
    return { top, m, ghost, ground: new THREE.Vector3(...at), lie: new THREE.Euler(...turn), t: 0, up: false };
  });
  // Rope and hook, once there is a boom to hang them from.
  const hook = new THREE.Group();
  hook.position.set(0, 2.05, 3.85);
  hook.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6).translate(0, -0.5, 0), black));
  const claw = mesh(new THREE.TorusGeometry(0.2, 0.07, 10, 20, 4.4), solid('#ffc93c'));
  hook.add(claw);
  crane.add(hook);

  const me = cutout(assets.me, 2.5 * (546 / 1616), 2.5);
  me.position.set(0.12, H + 0.95, 0.35);
  me.rotation.x = -0.2;
  group.add(me);

  // Where each part ends up, in the group's own space.
  group.updateMatrixWorld(true);
  const place = new THREE.Vector3(), turnTo = new THREE.Quaternion(), lying = new THREE.Quaternion();
  group.worldToLocal(crane.getWorldPosition(place));
  crane.getWorldQuaternion(turnTo);

  const next = () => parts.find((q) => !q.up);
  let touched = false, jump = 0;
  // Once it's all up, the same button takes it down again.
  const raise = () => { const q = next(); touched = true; if (q) q.up = true; else parts.forEach((x) => { x.up = false; }); tick(); };
  const above = peg(group, 0.4, H + 4.2, 0);
  return {
    group,
    targets: [...parts.map((q) => q.m), me],
    tap(m) {
      if (m === me) { jump = 1; return; }
      if (next()?.m === m) raise();
    },
    // On a phone the longest part would lie half off the screen.
    arrange(tall) { parts[3].ground.x = tall ? 2.1 : 2.9; },
    can: (m) => m === me || next()?.m === m,
    tags: [{ label: () => (next() ? 'Lift' : 'Again'), on: () => next()?.top ?? above, press: raise }],
    status: () => (!touched ? '' : next() ? `${parts.filter((x) => x.up).length} of 4 parts up` : 'Crane ready'),
    update({ p, dt, time }) {
      if (!touched) parts.forEach((q, i) => { q.up = p > 0.6 + i * 0.09; });
      const wait = next();
      parts.forEach((q) => {
        q.t = clamp(q.t + (q.up ? dt / 1.3 : -dt / 0.7));
        const t = ease(q.t), rise = ease(clamp(q.t * 1.5)), over = ease(clamp(q.t * 2 - 1));
        q.m.position.set(mix(q.ground.x, place.x, over), mix(q.ground.y, place.y, rise) + Math.sin(Math.PI * t) * 1.6, mix(q.ground.z, place.z, over));
        q.m.quaternion.slerpQuaternions(lying.setFromEuler(q.lie), turnTo, rise);
        q.ghost.visible = q.t < 1;
        const mine = q === wait;
        q.m.scale.setScalar(mine ? 1 + 0.05 * Math.sin(time * 5) : 1);
        q.m.children.forEach((c) => { (c as THREE.Mesh).material = mine ? lit : c.userData.own; });
      });
      const ready = parts[3].t >= 1;
      hook.visible = ready;
      const drop = 1.1 + 0.5 * Math.sin(time * 0.8);
      hook.children[0].scale.y = drop;
      claw.position.y = -drop - 0.18;
      rotor.rotation.z -= dt * mix(0.3, 0.7, p);
      jump = chase(jump, 0, 5, dt);
      me.position.y = H + 0.95 + Math.sin(Math.PI * clamp(jump)) * 0.9;
    },
  };
}
