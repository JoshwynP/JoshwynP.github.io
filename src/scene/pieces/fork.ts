// Three big tiles side by side on the home page, one for each story. Clicking one goes there.
import * as THREE from 'three';
import { surfaces } from '../../data/surfaces';
import type { Lettering } from '../../lib/lettering';
import { chase, mesh, solid, type Assets, type Piece } from '../kit';
import type { Shot } from '../stage';
import { label, mini, tileShape } from './contents';
import * as awards from './awards';
import * as chrysalis from './chrysalis';
import * as geotab from './geotab';
import * as goose from './waterloo';
import * as liftwerx from './liftwerx';
import * as sw1ft from './sw1ft';

export const shot: Shot = {
  full: true, pitch: 40, w: 10.1, h: 4.6, lift: 0.3, sun: [-52, 40],
  wide: { x: 0, y: 0.16, fw: 0.94, fh: 0.74 },
  tall: { x: 0, y: 0.2, fw: 0.94, fh: 0.74, w: 4.7, h: 7.4 },
  ball: { wide: [0.62, 0], tall: [0.8, -0.04] },
};
const HIGH = 0.45;

export function build(assets: Assets, letters: Record<string, Lettering>): Piece {
  const group = new THREE.Group(), done = (m: { build(a: Assets, l: Record<string, Lettering>): Piece }) => {
    const p = m.build(assets, letters);
    for (let i = 0; i < 40; i++) p.update?.({ time: i / 20, dt: 0.05, p: 1, here: false });
    return p.group;
  };
  const tiles = ([
    ['Work', '/jobs/', 'sky', done(geotab), done(liftwerx)],
    ['Projects', '/projects/', 'pink', done(chrysalis), done(sw1ft)],
    ['School', '/school/', 'grass', done(goose), done(awards)],
  ] as const).map(([name, href, surface, first, second]) => {
    const g = new THREE.Group(), a = new THREE.Group(), b = new THREE.Group();
    const base = mesh(new THREE.BufferGeometry(), solid(surfaces[surface].ground, { roughness: 0.55 }));
    const word = label(letters[name], 1, surfaces[surface].ink, 0, HIGH, 0);
    a.add(mini(first, 3.6, 2.9, 3.6));
    b.add(mini(second, 3.4, 2.8, 3.8));
    g.add(base, word, a, b);
    group.add(g);
    return { g, href, wide: letters[name].width / 100, base, word, a, b, up: 0 };
  });
  let over = -1;
  const piece: Piece = {
    group,
    serve: true,
    targets: tiles.map((c) => c.g),
    tap(m) { const c = tiles.find((x) => x.g === m); if (c) piece.go?.(c.href); },
    hover(m) { over = tiles.findIndex((c) => c.g === m); },
    // Side by side on a wide screen, stacked on a phone.
    arrange(tall) {
      const W = tall ? 9.2 : 6, D = tall ? 4.5 : 8.2, GAP = tall ? 0.35 : 0.4;
      tiles.forEach((c, i) => {
        c.g.position.set(tall ? 0 : (i - 1) * (W + GAP), 0, tall ? (i - 1) * (D + GAP) : 0);
        c.base.geometry.dispose();
        c.base.geometry = tileShape(W, D, HIGH);
        const size = tall ? 1.05 : Math.min(1.05, (W - 1) / c.wide);
        c.word.scale.set(size, 1, size * 1.36);
        c.word.position.set(-W / 2 + 0.45, HIGH + 0.012, D / 2 - 0.5);
        c.a.position.set(tall ? 2.6 : -0.9, HIGH, tall ? 0.4 : 0.5);
        c.b.position.set(tall ? -1.6 : 1.1, HIGH, tall ? -0.95 : -2.2);
        c.b.scale.setScalar(tall ? 0.72 : 1);
      });
    },
    update({ dt, time }) {
      tiles.forEach((c, i) => {
        c.up = chase(c.up, i === over ? 1 : 0, 10, dt);
        c.g.position.y = c.up * 0.55;
        c.a.rotation.y = c.up * Math.sin(time * 1.3) * 0.2;
      });
    },
  };
  piece.arrange!(false);
  return piece;
}
