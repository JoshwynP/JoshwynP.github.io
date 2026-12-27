// Three courts side by side on the home page, one for each story. Clicking one goes there.
import * as THREE from 'three';
import { surfaces } from '../../data/surfaces';
import type { Lettering } from '../../lib/lettering';
import { chase, flat, letterGeometry, paint, paintMaterial, type Assets, type Piece } from '../kit';
import type { Shot } from '../stage';
import { mini } from './contents';
import * as awards from './awards';
import * as chrysalis from './chrysalis';
import * as geotab from './geotab';
import * as goose from './waterloo';
import * as liftwerx from './liftwerx';
import * as sw1ft from './sw1ft';

export const shot: Shot = {
  pitch: 40, w: 10.1, h: 4.6, lift: 0.3, sun: [-52, 40],
  wide: { x: 0, y: 0.16, fw: 0.94, fh: 0.74 },
  tall: { x: 0, y: 0.2, fw: 0.94, fh: 0.74, w: 4.7, h: 7.4 },
  title: { wide: { x: -0.93, y: 0, w: 0.4 }, tall: { x: -0.9, y: -0.42, w: 0.4 } },
  ball: { wide: [0.22, -0.8], tall: [0.8, -0.04] },
};
export function build(assets: Assets, letters: Record<string, Lettering>): Piece {
  const group = new THREE.Group(), white = paintMaterial('#ffffff');
  const spot = new THREE.Vector3(-3, 0, 3), done = (m: { build(a: Assets, l: Record<string, Lettering>): Piece }) => {
    const p = m.build(assets, letters);
    for (let i = 0; i < 40; i++) p.update?.({ time: i / 20, dt: 0.05, p: 1, here: false, spot, hits: 0 });
    return p.group;
  };
  const courts = ([
    ['Jobs', '/jobs/', 'sky', done(geotab), done(liftwerx)],
    ['Projects', '/projects/', 'pink', done(chrysalis), done(sw1ft)],
    ['School', '/school/', 'grass', done(goose), done(awards)],
  ] as const).map(([name, href, surface, first, second]) => {
    const g = new THREE.Group(), l = letters[name];
    const outer = paint(flat(1, 1), white, 3), inner = paint(flat(1, 1), surfaces[surface].ground, 4), line = paint(flat(1, 0.09), white, 5);
    const word = paint(l ? letterGeometry(l) : new THREE.BufferGeometry(), white, 6);
    const pad = new THREE.Mesh(flat(1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));
    pad.position.y = 0.01;
    const a = new THREE.Group(), b = new THREE.Group();
    a.add(mini(first, 3.6, 2.9, 3.6));
    b.add(mini(second, 3.4, 2.8, 3.8));
    g.add(outer, inner, line, word, pad, a, b);
    group.add(g);
    return { g, href, wide: (l?.width ?? 100) / 100, outer, inner, line, word, pad, a, b, up: 0 };
  });
  let over = -1;
  const piece: Piece = {
    group,
    targets: courts.map((c) => c.g),
    tap(m) { const c = courts.find((x) => x.g === m); if (c) piece.go?.(c.href); },
    hover(m) { over = courts.findIndex((c) => c.g === m); },
    // Side by side on a wide screen, stacked on a phone.
    arrange(tall) {
      const W = tall ? 9.2 : 6, D = tall ? 4.5 : 8.2, GAP = tall ? 0.35 : 0.4;
      courts.forEach((c, i) => {
        c.g.position.set(tall ? 0 : (i - 1) * (W + GAP), 0, tall ? (i - 1) * (D + GAP) : 0);
        c.outer.scale.set(W, 1, D);
        c.inner.scale.set(W - 0.3, 1, D - 0.3);
        c.pad.scale.set(W, 1, D);
        const size = (tall ? 3.9 : W - 1.3) / Math.max(c.wide, tall ? 3.4 : 3), deep = size * 1.35;
        c.word.scale.set(size, 1, deep);
        c.word.position.set(tall ? -W / 2 + 0.5 : (-c.wide * size) / 2, 0, tall ? D / 2 - 0.55 : D / 2 - 0.75);
        c.line.scale.set(tall ? 0.001 : W - 0.3, 1, 1);
        c.line.position.set(0, 0, D / 2 - 0.55 - deep * 1.05 - 0.2);
        c.a.position.set(tall ? 2.6 : -0.9, 0, tall ? 0.4 : 0.05);
        c.b.position.set(tall ? -1.6 : 1.1, 0, tall ? -0.95 : -2.4);
        c.b.scale.setScalar(tall ? 0.72 : 1);
      });
    },
    update({ dt, time }) {
      courts.forEach((c, i) => {
        c.up = chase(c.up, i === over ? 1 : 0, 9, dt);
        const hop = c.up * (0.3 + Math.abs(Math.sin(time * 4.2)) * 0.3);
        c.a.position.y = hop;
        c.b.position.y = c.up * (0.3 + Math.abs(Math.sin(time * 4.2 + 1)) * 0.3);
        c.a.rotation.y = c.up * Math.sin(time * 1.7) * 0.25;
      });
    },
  };
  piece.arrange!(false);
  return piece;
}
