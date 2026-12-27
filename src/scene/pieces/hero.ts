// Joshwyn, cut out of a photo taken on top of a wind turbine in Texas.
import * as THREE from 'three';
import { cutout, type Assets, type Piece } from '../kit';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 29, w: 1.6, h: 3.7, lift: 3, sun: [128, 34],
  wide: { x: 0.56, y: -0.04, fw: 0.9, fh: 0.86 },
  tall: { x: 0.3, y: 0.3, fw: 0.62, fh: 0.56 },
  overlap: 0.12,
  ball: { wide: [0.12, -0.72], tall: [-0.66, 0.14] },
  front: true,
  title: { wide: { x: -0.93, y: -0.2, w: 1.36 }, tall: { x: -0.92, y: -0.3, w: 1.84 } },
};
export function build(assets: Assets): Piece {
  const group = new THREE.Group();
  const me = cutout(assets.me, 6.4 * (477 / 1547), 6.4);
  me.rotation.x = -0.26;
  group.add(me);
  return { group, serve: true };
}
