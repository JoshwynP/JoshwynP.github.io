// The app on a big screen, and six cards for a made-up course. Flipping one shows if AI is allowed for it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cards } from '../../data/props';
import type { Lettering } from '../../lib/lettering';
import { box, chase, letterGeometry, mesh, peg, picture, solid, type Assets, type Piece } from '../kit';
import { tick } from '../sound';
import type { Shot } from '../stage';

export const shot: Shot = {
  pitch: 42, w: 5.7, h: 5, lift: 0.8, sun: [-52, 38],
  wide: { x: 0.45, y: 0, fw: 0.52, fh: 0.84 },
  title: { wide: { x: -0.925, y: 0.04, w: 0.84 }, tall: { x: -0.9, y: -0.2, w: 1.5 } },
  ball: { wide: [-0.03, -0.74], tall: [0.84, 0.1] },
  tall: { x: 0, y: 0.26, fw: 0.95, fh: 0.62 },
};
export function build(assets: Assets, letters: Record<string, Lettering>): Piece {
  const group = new THREE.Group(), ink = solid('#1a1023', { roughness: 0.5 }), white = solid('#ffffff', { roughness: 0.55 });
  const screen = new THREE.Group(), W = 6.4, H = 3.6;
  screen.add(mesh(new RoundedBoxGeometry(W + 0.3, H + 0.3, 0.26, 3, 0.08).translate(0, H / 2 + 0.15, -0.14), ink));
  if (assets.cover) screen.add(new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(0, H / 2 + 0.15, 0), new THREE.MeshBasicMaterial({ map: picture(assets.cover) })));
  screen.rotation.x = -0.3;
  screen.position.set(0, 0.05, -2.9);
  const foot = box(2.2, 0.16, 2.2, solid('#8cc0ff'));
  foot.position.set(0, 0, -3.7);
  group.add(screen, foot);

  const shape = new RoundedBoxGeometry(3.35, 0.16, 2, 3, 0.07);
  const backs = { Allowed: solid('#57b877'), 'Ask first': solid('#ffd23f'), 'Not allowed': solid('#3b1c4e') };
  const word = (text: string, size: number, material: THREE.Material, under: boolean) => {
    const l = letters[text];
    if (!l) return new THREE.Group();
    const s = Math.min(size, (2.85 / l.width) * 100);
    const g = letterGeometry(l).scale(s, 1, s).translate((-l.width / 200) * s, under ? 0.095 : 0.085, s * 0.35);
    if (under) g.rotateX(Math.PI);
    return new THREE.Mesh(g, material);
  };
  const list = cards.map((c, i) => {
    const g = new THREE.Group(), body = mesh(shape, white);
    const cover = mesh(new RoundedBoxGeometry(3.34, 0.1, 1.99, 3, 0.05).translate(0, -0.036, 0), backs[c.rule]);
    g.add(body, cover, word(c.label, 0.52, ink, false), word(c.rule, 0.56, c.rule === 'Not allowed' ? white : ink, true));
    g.position.set(((i % 3) - 1) * 3.75, 0.1, i < 3 ? 0.35 : 2.75);
    group.add(g);
    return { g, c, mark: peg(group, g.position.x, 0.25, g.position.z - 0.5), over: false, a: 0 };
  });
  let last = -1, auto = true;
  const flip = (i: number) => { list[i].over = !list[i].over; last = i; tick(); };
  return {
    group,
    targets: list.map((q) => q.g),
    tap(m) { auto = false; flip(list.findIndex((q) => q.g === m)); },
    tags: [{
      label: () => (list.some((q) => !q.over) ? 'Flip' : 'Again'),
      on: () => (list.find((q) => !q.over) ?? list[0]).mark,
      press() { auto = false; const i = list.findIndex((q) => !q.over); if (i >= 0) flip(i); else { list.forEach((q) => { q.over = false; }); last = -1; tick(); } },
    }],
    status: () => (last < 0 ? '' : list[last].over ? `${list[last].c.label}: ${list[last].c.rule.toLowerCase()}` : ''),
    update({ p, dt }) {
      if (auto) list.forEach((q, i) => { q.over = p > 0.6 + ((i * 2) % 5) * 0.06 && i % 2 === 0; });
      for (const q of list) {
        const goal = q.over ? Math.PI : 0;
        q.a = chase(q.a, goal, 9, dt);
        q.g.rotation.x = q.a;
        q.g.position.y = 0.1 + Math.sin(q.a) * 1.15;
      }
    },
  };
}
