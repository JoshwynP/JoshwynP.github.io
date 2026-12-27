// A stack of textbooks. Pulling one out says what I made in that class.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { books } from '../../data/props';
import type { Lettering } from '../../lib/lettering';
import { chase, mesh, noise, sign, solid, peg, type Assets, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 21, w: 4.4, h: 3.6, lift: 2.9, sun: [-112, 48],
  wide: { x: 0.42, y: 0.05, fw: 0.52, fh: 0.8 },
  tall: { x: 0, y: 0.27, fw: 0.88, fh: 0.6 },
};
const LOOKS: [string, string][] = [['#0f3d2e', '#ffffff'], ['#ffa3c0', '#1a1023'], ['#3b1c4e', '#ffffff'], ['#8cc0ff', '#1a1023'], ['#ffffff', '#1a1023'], ['#e2ff3d', '#1a1023'], ['#ad95fc', '#1a1023']];

export function build(_: Assets, letters: Record<string, Lettering>): Piece {
  const group = new THREE.Group(), paper = solid('#fbf4e4');
  let y = 0;
  const list = books.map((b, i) => {
    const w = 6.3 + noise(i, 2) * 1.2, h = 0.7 + noise(i, 6) * 0.22, d = 4.1, [cover, ink] = LOOKS[i % LOOKS.length], g = new THREE.Group();
    const skin = solid(cover, { roughness: 0.55 });
    g.add(mesh(new RoundedBoxGeometry(w - 0.16, h - 0.14, d - 0.14, 2, 0.03).translate(0, h / 2, -0.04), paper));
    for (const at of [0.045, h - 0.045]) g.add(mesh(new RoundedBoxGeometry(w, 0.09, d, 2, 0.03).translate(0, at, 0), skin));
    g.add(mesh(new RoundedBoxGeometry(w, h, 0.16, 3, 0.07).translate(0, h / 2, d / 2 - 0.02), skin));
    const l = letters[b.title];
    if (l) {
      const s = sign(l, 0.52, solid(ink), w - 0.9);
      s.position.set(0, h / 2 - s.userData.size * 0.36, d / 2 + 0.068);
      g.add(s);
    }
    g.position.set((noise(i, 4) - 0.5) * 0.7, y, 0);
    g.rotation.y = (noise(i, 8) - 0.5) * 0.2;
    y += h + 0.005;
    group.add(g);
    return { g, mark: peg(g, w / 2 - 0.7, h, d / 2), x: g.position.x, base: g.position.y, turn: g.rotation.y, out: 0 };
  });
  let open = -1, over = -1;
  const pull = (i: number) => { open = open === i ? -1 : i; tick(); };
  const next = () => (open <= 0 ? list.length - 1 : open - 1);
  return {
    group,
    targets: list.map((b) => b.g),
    tap(m) { pull(list.findIndex((b) => b.g === m)); },
    hover(m) { over = list.findIndex((b) => b.g === m); },
    tags: [{ label: 'Open', on: () => list[next()].mark, press: () => pull(next()) }],
    status: () => { if (open < 0) return ''; const { note, href, label } = books[open]; return { text: note, href, label }; },
    update({ p, dt }) {
      group.rotation.y = -0.2 + p * 0.22;
      list.forEach((b, i) => {
        b.out = chase(b.out, i === open ? 1 : i === over ? 0.16 : 0, 9, dt);
        b.g.position.set(b.x, b.base + 0, b.out * (i < 2 ? 0.8 : 1.7));
        b.g.rotation.y = b.turn * (1 - b.out);
      });
    },
  };
}
