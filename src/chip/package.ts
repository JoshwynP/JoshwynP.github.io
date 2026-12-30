import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { DIE } from './floorplan';

/** Heights, as a share of the package's width. */
export const Z = { substrate: 0.03, die: 0.052, ring: 0.05 };

/** A softly lit white room, for reflections. */
export function studio(renderer: THREE.WebGLRenderer) {
  const room = new THREE.Scene(), panel = (w: number, h: number, x: number, y: number, z: number, light: number) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(light, light, light * 1.02), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  room.add(new THREE.Mesh(new THREE.SphereGeometry(30, 32, 16), new THREE.MeshBasicMaterial({ color: 0x9aa0a8, side: THREE.BackSide })));
  panel(14, 10, -8, 10, 15, 4.6); panel(4, 16, 14, 2, 8, 4); panel(18, 3, 0, -16, 7, 2.4);
  const maker = new THREE.PMREMGenerator(renderer), map = maker.fromScene(room, 0.03).texture;
  maker.dispose();
  return map;
}

/** Small ceramic parts with metal ends. Each is [x, y, width, height, turned]. */
export function smallParts(list: [number, number, number, number, boolean][], z: number, tall: number, body: THREE.ColorRepresentation) {
  const g = new THREE.Group(), m = new THREE.Matrix4();
  const make = (material: THREE.Material, n: number) => new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 2, 0.09), material, n);
  const bodies = make(new THREE.MeshStandardMaterial({ color: body, roughness: 0.55 }), list.length);
  const ends = make(new THREE.MeshStandardMaterial({ color: 0xc9cdd2, metalness: 0.9, roughness: 0.34 }), list.length * 2);
  list.forEach(([x, y, w, h, turned], i) => {
    bodies.setMatrixAt(i, m.makeScale(turned ? w * 0.94 : w * 0.6, turned ? h * 0.6 : h * 0.94, tall * 0.96).setPosition(x, y, z + tall / 2));
    for (const s of [-1, 1]) ends.setMatrixAt(i * 2 + (s > 0 ? 1 : 0), m.makeScale(turned ? w : w * 0.24, turned ? h * 0.24 : h, tall).setPosition(x + (turned ? 0 : s * w * 0.38), y + (turned ? s * h * 0.38 : 0), z + tall / 2));
  });
  g.add(bodies, ends);
  return g;
}

/** Everything around the die, one unit wide and centred on the origin. */
export function makePackage() {
  const g = new THREE.Group(), half = DIE / 2;
  const base = new THREE.Mesh(new RoundedBoxGeometry(1, 1, Z.substrate, 3, 0.008).translate(0, 0, Z.substrate / 2), new THREE.MeshStandardMaterial({ color: 0x0c1016, roughness: 0.42, metalness: 0.1 }));
  g.add(base);

  // Metal frame around the edge.
  const shape = new THREE.Shape(), hole = new THREE.Path();
  const rounded = (s: THREE.Path, a: number, r: number) => { s.moveTo(-a + r, -a); s.lineTo(a - r, -a); s.absarc(a - r, -a + r, r, -Math.PI / 2, 0, false); s.lineTo(a, a - r); s.absarc(a - r, a - r, r, 0, Math.PI / 2, false); s.lineTo(-a + r, a); s.absarc(-a + r, a - r, r, Math.PI / 2, Math.PI, false); s.lineTo(-a, -a + r); s.absarc(-a + r, -a + r, r, Math.PI, Math.PI * 1.5, false); };
  rounded(shape, 0.488, 0.022); rounded(hole, 0.452, 0.012); shape.holes.push(hole);
  const ring = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: Z.ring - Z.substrate, bevelEnabled: true, bevelSize: 0.002, bevelThickness: 0.002, bevelSegments: 2, curveSegments: 10 }).translate(0, 0, Z.substrate), new THREE.MeshStandardMaterial({ color: 0xaeb4bc, metalness: 1, roughness: 0.42 }));
  g.add(ring);

  // Resin that holds the die down.
  const fill = new THREE.Mesh(new THREE.CylinderGeometry((half + 0.002) * Math.SQRT2, (half + 0.017) * Math.SQRT2, 0.014, 4, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).translate(0, 0, Z.substrate + 0.007), new THREE.MeshStandardMaterial({ color: 0x07090d, roughness: 0.3, flatShading: true }));
  g.add(fill);

  // Capacitors between the die and the frame.
  const caps: [number, number, number, number, boolean][] = [], c = 0.417;
  for (let i = 0; i < 19; i++) {
    const a = -0.378 + i * 0.042;
    if (i % 5 !== 4) { caps.push([a, c, 0.024, 0.013, false], [a, -c, 0.024, 0.013, false], [-c, a, 0.013, 0.024, true], [c, a, 0.013, 0.024, true]); }
  }
  g.add(smallParts(caps, Z.substrate, 0.011, 0xa08c78));
  return g;
}
