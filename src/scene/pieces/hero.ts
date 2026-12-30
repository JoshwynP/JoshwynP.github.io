// Joshwyn's headshot as a framed print standing on the court.
import * as THREE from 'three';
import { mesh, picture, solid, type Assets, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 27, w: 4.9, h: 5.4, lift: 2.9, sun: [142, 50],
  wide: { x: 0.55, y: -0.06, fw: 0.8, fh: 1.12 },
  tall: { x: 0.3, y: 0.42, fw: 0.9, fh: 0.62, w: 4.5, h: 4.5 },
  overlap: 0.1,
  ball: { wide: [0.1, -0.74], tall: [-0.6, 0.16] },
  front: true,
  title: { wide: { x: -0.93, y: -0.1, w: 1.2 }, tall: { x: -0.92, y: -0.16, w: 1.7 } },
};
const W = 4.8, H = W * (1590 / 1240), RIM = 0.2;
export function build(assets: Assets): Piece {
  const group = new THREE.Group(), print = new THREE.Group();
  print.add(mesh(new THREE.BoxGeometry(W + RIM * 2, H + RIM * 2, 0.24).translate(0, H / 2 + RIM, -0.13), solid('#ffffff', { roughness: 0.5 })));
  print.add(new THREE.Mesh(new THREE.PlaneGeometry(W + RIM * 2, H + RIM * 2).translate(0, H / 2 + RIM, -0.005), new THREE.MeshBasicMaterial({ color: '#fff' })));
  print.add(new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, H / 2 + RIM, 0), new THREE.MeshBasicMaterial({ map: picture(assets.me), toneMapped: false })));
  print.rotation.x = -0.24;
  group.add(print);
  return { group, serve: true, update: ({ p }) => { group.rotation.y = -0.16 + p * 0.3; } };
}
