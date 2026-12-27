// A desk that nobody is sitting at yet. The lamp, laptop and chair all do something.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { box, chase, flat, mesh, peg, solid, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 27, w: 4.3, h: 3.4, lift: 1.5, sun: [-66, 46],
  wide: { x: 0.43, y: -0.02, fw: 0.5, fh: 0.76 },
  tall: { x: 0, y: 0.26, fw: 0.86, fh: 0.6 },
};
export function build(): Piece {
  const group = new THREE.Group();
  const white = solid('#ffffff', { roughness: 0.55 }), ink = solid('#1a1023'), sky = solid('#8cc0ff'), pink = solid('#ffa3c0'), green = solid('#0f3d2e'), leaf = solid('#57b877');

  const desk = new THREE.Group();
  desk.add(mesh(new RoundedBoxGeometry(5.6, 0.18, 2.5, 3, 0.07).translate(0, 1.95, 0), white));
  for (const [x, z] of [[-2.5, -0.95], [2.5, -0.95], [-2.5, 0.95], [2.5, 0.95]]) { const leg = box(0.15, 1.88, 0.15, ink); leg.position.set(x, 0, z); desk.add(leg); }
  const drawers = mesh(new RoundedBoxGeometry(1.3, 1.45, 2.1, 3, 0.05).translate(1.7, 1.12, 0), sky);
  desk.add(drawers);
  for (let i = 0; i < 3; i++) desk.add(mesh(new THREE.BoxGeometry(0.4, 0.06, 0.08).translate(1.7, 0.72 + i * 0.45, 1.08), ink));
  group.add(desk);

  const laptop = new THREE.Group();
  laptop.position.set(-0.35, 2.05, -0.1);
  laptop.rotation.y = 0.12;
  laptop.add(mesh(new RoundedBoxGeometry(1.75, 0.08, 1.15, 2, 0.03).translate(0, 0.04, 0.3), ink));
  const keys = mesh(flat(1.5, 0.5, 0, 0.12), solid('#4a3a58'));
  keys.position.y = 0.085;
  laptop.add(keys);
  const lid = new THREE.Group();
  lid.position.set(0, 0.07, -0.27);
  lid.add(mesh(new RoundedBoxGeometry(1.75, 1.15, 0.07, 2, 0.03).translate(0, 0.57, 0), ink));
  // What's on the screen: a few of the courts from this site.
  const bright = ['#e4502e', '#ffa3c0', '#8cc0ff', '#ad95fc', '#57b877', '#e2ff3d'];
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.46).translate(-0.53 + (i % 3) * 0.53, 0.82 - Math.floor(i / 3) * 0.5, 0.045), new THREE.MeshBasicMaterial({ color: bright[i] }));
    lid.add(t);
  }
  laptop.add(lid);
  group.add(laptop);

  const lamp = new THREE.Group();
  lamp.position.set(-2.15, 2.04, -0.45);
  lamp.add(mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.09, 26).translate(0, 0.045, 0), green));
  const pole = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.6, 10).translate(0, 0.8, 0), green);
  lamp.add(pole);
  const shade = mesh(new THREE.CylinderGeometry(0.2, 0.52, 0.55, 26, 1, true).translate(0, 1.62, 0), solid('#e2ff3d', { side: THREE.DoubleSide, emissive: '#e2ff3d', emissiveIntensity: 0 }));
  const glow = new THREE.Mesh(new THREE.ConeGeometry(1.25, 1.5, 32, 1, true).translate(0, 0.72, 0), new THREE.MeshBasicMaterial({ color: '#fff6b0', transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }));
  lamp.add(shade, glow);
  group.add(lamp);

  const mug = mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.36, 22).translate(0.85, 2.22, 0.35), pink);
  const handle = mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 18).translate(1.05, 2.22, 0.35), pink);
  group.add(mug, handle);
  const plant = new THREE.Group();
  plant.position.set(2.1, 2.04, -0.35);
  plant.add(mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.46, 22).translate(0, 0.23, 0), pink));
  for (let i = 0; i < 9; i++) {
    const l = mesh(new THREE.SphereGeometry(0.5, 12, 8).scale(0.24, 1, 0.09).translate(0, 0.5, 0), leaf);
    l.position.y = 0.36;
    l.rotation.set(0, i * 2.4, 0);
    l.rotateX(0.25 + (i % 3) * 0.28);
    plant.add(l);
  }
  group.add(plant);

  const chair = new THREE.Group();
  chair.position.set(-0.25, 0, 2.35);
  for (let i = 0; i < 5; i++) {
    const arm = mesh(new THREE.BoxGeometry(0.74, 0.08, 0.11).translate(0.37, 0.17, 0), ink);
    arm.rotation.y = (i / 5) * Math.PI * 2;
    const wheel = mesh(new THREE.SphereGeometry(0.1, 12, 8), ink);
    wheel.position.set(Math.cos(arm.rotation.y) * 0.72, 0.1, -Math.sin(arm.rotation.y) * 0.72);
    chair.add(arm, wheel);
  }
  chair.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.85, 12).translate(0, 0.6, 0), ink));
  const seat = new THREE.Group();
  seat.add(mesh(new RoundedBoxGeometry(1.35, 0.24, 1.25, 4, 0.11).translate(0, 1.12, 0), sky));
  seat.add(mesh(new RoundedBoxGeometry(1.25, 1.35, 0.2, 4, 0.1).rotateX(-0.12).translate(0, 2.05, 0.68), sky));
  seat.add(mesh(new THREE.BoxGeometry(0.14, 0.8, 0.09).translate(0, 1.35, 0.7), ink));
  seat.rotation.y = 0.6;
  chair.add(seat);
  group.add(chair);

  let on = false, open = 1, wide = 1, spin = 0, light = 0;
  const flick = () => { on = !on; tick(); }, turn = () => { spin += 15; tick(); };
  const piece: Piece = {
    group,
    targets: [lamp, laptop, chair, mug],
    tap(m) {
      if (m === lamp) flick(); else if (m === laptop) piece.go?.('/resume/'); else if (m === mug) mug.position.y = 0.6; else turn();
    },
    tags: [
      { label: 'Light', on: peg(lamp, 0, 1.95, 0), press: flick },
      { label: 'Resume', on: peg(laptop, 0, 1.25, -0.3), press: () => piece.go?.('/resume/') },
      { label: 'Spin', on: peg(chair, 0.5, 1.4, 0.6), press: turn },
    ],
    update({ dt, p, here }) {
      group.rotation.y = -0.34 + p * 0.16;
      open = p > 0.02 || here ? 1 : 0;
      wide = chase(wide, open, 4, dt);
      lid.rotation.x = 1.5 * (1 - wide) - 0.24 * wide;
      seat.rotation.y += spin * dt;
      spin = chase(spin, 0, 1.3, dt);
      light = chase(light, on ? 1 : 0, 12, dt);
      (shade.material as THREE.MeshStandardMaterial).emissiveIntensity = light * 0.9;
      glow.material.opacity = light * 0.42;
      mug.position.y = chase(mug.position.y, 0, 7, dt);
      handle.position.y = mug.position.y;
    },
  };
  return piece;
}
