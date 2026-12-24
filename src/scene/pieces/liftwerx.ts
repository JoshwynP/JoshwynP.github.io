// A wind turbine that starts as a VR wireframe and turns solid as you scroll.
import * as THREE from 'three';
import { box, cutout, during, mesh, mix, solid, type Assets, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 25, w: 5.4, h: 7.1, lift: 5.7, sun: [112, 43],
  wide: { x: 0.42, y: -0.03, fw: 0.6, fh: 0.86 },
  tall: { x: 0.08, y: 0.3, fw: 0.96, fh: 0.66 },
};

function blade(L: number) {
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

export function build(assets: Assets): Piece {
  const group = new THREE.Group(), H = 8.2;
  const above = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0), below = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const white = solid('#ffffff', { clippingPlanes: [above], clipShadows: true, side: THREE.DoubleSide, roughness: 0.5 });
  const green = solid('#1f9d4d', { clippingPlanes: [above], clipShadows: true });
  const black = solid('#1c1c22', { clippingPlanes: [above], clipShadows: true });
  const wire = new THREE.LineBasicMaterial({ color: '#ffffff', clippingPlanes: [below] });
  const add = (parent: THREE.Object3D, m: THREE.Mesh, edges = 24) => {
    parent.add(m);
    const l = new THREE.LineSegments(edges ? new THREE.EdgesGeometry(m.geometry, edges) : new THREE.WireframeGeometry(m.geometry), wire);
    l.position.copy(m.position); l.rotation.copy(m.rotation);
    parent.add(l);
    return m;
  };

  add(group, mesh(new THREE.CylinderGeometry(0.3, 0.56, H, 18, 10, true).translate(0, H / 2, 0), white), 0);
  add(group, box(1.7, 0.16, 1.7, white));

  const head = new THREE.Group();
  head.position.y = H;
  head.rotation.y = 0.42;
  group.add(head);
  const nacelle = new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-0.5, 0); s.lineTo(0.5, 0); s.lineTo(0.55, 0.75); s.lineTo(0.42, 0.95); s.lineTo(-0.42, 0.95); s.lineTo(-0.55, 0.75); return s; })(), { depth: 3, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 2 }).translate(0, -0.1, -2.1);
  add(head, mesh(nacelle, white));

  // The crane that sits on top of the turbine.
  const crane = new THREE.Group();
  crane.position.set(0, 0.86, -1.1);
  head.add(crane);
  add(crane, box(0.95, 0.3, 1.1, green));
  add(crane, mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.9, 18).translate(0, 0.75, -0.2), black));
  add(crane, mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.16, 18).translate(0, 1.2, -0.2), green));
  const boom = add(crane, mesh(new THREE.BoxGeometry(0.2, 0.26, 2.9).translate(0, 0, 1.1), black));
  boom.position.set(0, 1.45, -0.2);
  const drum = add(crane, mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.34, 22).rotateZ(Math.PI / 2), green));
  drum.position.set(0, 1.72, -0.55);
  crane.rotation.y = 1.9;

  const rotor = new THREE.Group();
  rotor.position.set(0, 0.38, 1.28);
  head.add(rotor);
  add(rotor, mesh(new THREE.SphereGeometry(0.42, 20, 14).scale(1, 1, 1.15), white), 0);
  const geo = blade(4.1);
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI * 2) / 3;
    const b = add(arm, mesh(geo, white), 0);
    b.position.y = 0.25;
    (arm.children[1] as THREE.Object3D).position.y = 0.25;
    rotor.add(arm);
  }

  const me = cutout(assets.me, 2.3 * (546 / 1616), 2.3);
  me.position.set(0.02, H + 0.82, 0.25);
  me.rotation.x = -0.2;
  group.add(me);

  const world = new THREE.Vector3();
  return {
    group,
    update({ p, time, dt }) {
      void time;
      const cut = mix(-0.2, H + 6, during(p, 0.08, 0.72));
      group.getWorldPosition(world);
      above.constant = world.y + cut;
      below.constant = -(world.y + cut);
      rotor.rotation.z -= dt * mix(0.25, 0.8, p);
      me.visible = cut > H + 0.9;
      me.scale.setScalar(during(cut, H + 0.9, H + 2.2) || 0.001);
    },
  };
}
