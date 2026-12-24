// The default scene: the project's cover picture on a big slab. Used when a project has no scene of its own.
import * as THREE from 'three';
import { box, mesh, picture, solid, type Assets, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 24, w: 5.4, h: 3.7, lift: 2.7, sun: [-55, 36],
  wide: { x: 0.4, y: 0.02, fw: 0.56, fh: 0.8 },
  tall: { x: 0, y: 0.27, fw: 0.92, fh: 0.6 },
};
export function build(assets: Assets): Piece {
  const group = new THREE.Group();
  const panel = new THREE.Group(), W = 9.6, H = 5.4;
  panel.add(mesh(new THREE.BoxGeometry(W + 0.36, H + 0.36, 0.3).translate(0, H / 2 + 0.18, -0.16), solid('#1a1023', { roughness: 0.5 })));
  if (assets.cover) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, H / 2 + 0.18, 0), new THREE.MeshBasicMaterial({ map: picture(assets.cover) }));
    panel.add(face);
  }
  panel.rotation.x = -0.2;
  panel.position.z = 0.4;
  const foot = box(2.6, 0.18, 2.6, solid('#e4502e'));
  foot.position.z = -0.7;
  group.add(panel, foot);
  return {
    group,
    update({ p, time }) { group.rotation.y = -0.2 + p * 0.25 + Math.sin(time * 0.4) * 0.03; },
  };
}
