// A row of painted courts with one stop on each, and a ball that travels between them.
import * as THREE from 'three';
import { surfaces, type SurfaceId } from '../data/surfaces';
import type { Lettering } from '../lib/lettering';
import { chase, clamp, ease, flat, letterGeometry, mix, paint, paintMaterial, type Assets, type Piece } from './kit';
import { pieceFor, type PieceModule } from './pieces';
import { Stage, blend, makeBall, type View } from './stage';

export interface StopData {
  id: string; name: string; surface: SurfaceId; title: Lettering[]; assets: Assets;
  /** Words the scene puts on its objects, by the text they say. */
  letters?: Record<string, Lettering>;
}
interface Stop extends StopData {
  module: PieceModule; piece: Piece; view: View; court: THREE.Group; words: THREE.Group;
  ground: THREE.Color; origin: THREE.Vector3; rest: THREE.Vector3;
  /** Where a visitor's last shot left the ball, until it moves on to another court. */
  left: THREE.Vector3 | null;
}

const RAD = Math.PI / 180;
const defaultBall = [-0.1, -0.5] as const;
const defaultTitle = { wide: { x: -0.925, y: 0, w: 0.92 }, tall: { x: -0.9, y: -0.2, w: 1.5 } };
const white = paintMaterial('#ffffff');

export class World {
  stage: Stage;
  stops: Stop[];
  ball = makeBall();
  /** Extra yaw and pitch from the pointer. */
  lean = { x: 0, y: 0 };
  /** Screen height (-1 to 1) of the top of each stop's text, so the painted name never lands on it. */
  textTops: () => number[] = () => [];
  /** 1 while the page is opening, falling to 0: swings the light round as the scene arrives. */
  opening = 0;
  /** Set while something else moves the ball, such as a visitor hitting it. */
  hit: THREE.Vector3 | null = null;
  hits = 0;
  /** Shows where a click would send the ball. */
  mark = paint(new THREE.RingGeometry(0.42, 0.54, 40).rotateX(-Math.PI / 2), '#e2ff3d', 9);
  private view!: View;
  private last = new THREE.Vector3();
  private mixed = new THREE.Color();
  private spot = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, data: StopData[], private travelOut = false, private still = '') {
    this.stage = new Stage(canvas);
    this.stage.renderer.localClippingEnabled = true;
    this.stops = data.map((d) => {
      const module = pieceFor(d.id), piece = module.build(d.assets, d.letters ?? {}), words = new THREE.Group();
      for (const line of d.title) words.add(paint(letterGeometry(line), white, 4));
      this.stage.scene.add(piece.group, words);
      return { ...d, module, piece, words, court: new THREE.Group(), view: null!, origin: new THREE.Vector3(), rest: new THREE.Vector3(), ground: new THREE.Color(surfaces[d.surface].ground), left: null };
    });
    // An opening court shows small copies of everything that comes after it.
    const done = this.stops.filter((s) => !s.piece.gather);
    this.stops.forEach((s) => s.piece.gather?.(done.map((o) => {
      for (let i = 0; i < 40; i++) o.piece.update?.({ time: i / 20, dt: 0.05, p: 1, here: false, spot: this.spot.set(-3, 0, 3), hits: 0 });
      return { id: o.id, name: o.name, surface: surfaces[o.surface].ground, group: o.piece.group };
    })));
    this.mark.visible = false;
    this.stage.scene.add(this.ball, this.mark);
    if (still) this.stops.forEach((s) => { s.words.visible = false; });
  }

  /** Works out where every court goes. Runs again whenever the window changes shape. */
  private layout() {
    const { stage } = this, tall = stage.isTall;
    const tops = this.textTops();
    let front = 0;
    this.stops.forEach((s, i) => {
      let { shot } = s.module;
      s.piece.arrange?.(tall);
      s.left = null;
      if (this.still) shot = { ...shot, wide: { x: 0, y: 0, fw: 0.9, fh: 0.92 }, title: undefined, ball: { wide: [-0.8, -0.74], tall: [-0.8, -0.74] } };
      const place = { ...(shot.title ?? defaultTitle)[tall ? 'tall' : 'wide'] };
      const em = Math.max(...s.title.map((l) => l.width), 1) / 100, top = tops[i];
      if (top !== undefined) place.y = tall ? top + 0.06 : Math.max(place.y, top + 0.13);
      // The menu covers more of a short screen.
      const menu = 1 - 136 / stage.renderer.domElement.clientHeight;
      if (tall) {
        // On a phone the scene takes whatever is left between the menu and the name.
        const name = place.y + (s.title.length && ((place.w * stage.aspect) / em) * (s.title.length * 0.86 - 0.12)), overlap = shot.overlap ?? 0;
        if (shot.ball) shot = { ...shot, ball: { ...shot.ball, tall: [shot.ball.tall[0], name + shot.ball.tall[1]] } };
        const low = name - overlap, high = Math.min(0.84, s.piece.status ? menu - 0.09 : menu);
        shot = { ...shot, tall: { ...shot.tall, y: (low + high) / 2, fh: Math.max(0.2, (high - low) / 2) } };
      }
      else if (!s.title.length && top !== undefined && !this.still) {
        // Nothing painted, so the scene gets the full width above the text.
        const low = top + 0.1, high = Math.min(0.86, menu);
        // The ball waits just above the text too.
        shot = { ...shot, wide: { ...shot.wide, y: (low + high) / 2, fh: Math.min(shot.wide.fh, (high - low) / 2) }, ...(shot.ball && { ball: { ...shot.ball, wide: [shot.ball.wide[0], top + 0.05] as const } }) };
      }
      else if (!this.still && shot.wide.y + shot.wide.fh > menu) {
        const low = shot.wide.y - shot.wide.fh;
        shot = { ...shot, wide: { ...shot.wide, y: (low + menu) / 2, fh: (menu - low) / 2 } };
      }
      const rest = stage.view(shot);
      // What the camera can see of the ground decides how big the court is.
      const near = stage.ground(rest, 1, -1), nearL = stage.ground(rest, -1, -1), far = stage.ground(rest, 0, 1.12);
      const sideR = stage.ground(rest, tall ? 1.12 : 1.05, 0.93).x, sideL = stage.ground(rest, -1.2, 0.88).x, lane = stage.ground(rest, 0.985, 0.93).x;
      const L = Math.min(sideL, nearL.x * 1.06), R = Math.max(sideR, near.x * 1.02), F = far.z - (R - L) * 0.06, N = near.z + 1.2;
      const x = i % 2 ? (R - L) * 0.16 : 0;
      const z = i === 0 ? 0 : front + 5 - F;
      s.origin.set(x, 0, z);
      front = z + N;
      s.view = { ...rest, x, z };
      s.piece.group.position.copy(s.origin);

      const [bx, by] = tall ? shot.ball?.tall ?? [0.84, place.y + 0.06] : shot.ball?.wide ?? defaultBall;
      s.rest.copy(s.piece.ball ? new THREE.Vector3() : stage.ground(rest, bx, by).setY(0));

      // The painted court: one field of colour, a border, and the inner lines behind the subject.
      s.court.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose(); });
      s.court.removeFromParent();
      const court = (s.court = new THREE.Group());
      if (this.still) { if (s.id === this.still) stage.scene.add(court.add(paint(flat(300, 300).translate(s.origin.x, 0, s.origin.z), s.ground, 1))); return; }
      const w = R - L, d = N - F, cx = (L + R) / 2, cz = (F + N) / 2, t = rest.dist * 0.0052;
      const line = (lw: number, ld: number, lx: number, lz: number) => court.add(paint(flat(lw, ld, lx, lz), white, 2));
      court.add(paint(flat(w, d, cx, cz), s.ground, 1));
      line(w, t, cx, F); line(w, t, cx, N); line(t, d + t, L, cz); line(t, d + t, R, cz);
      // Kept to the right of the menu, which it would otherwise run through.
      line(t, d, lane, cz);
      court.position.copy(s.origin);
      stage.scene.add(court);

      // The name, painted to fit the same part of the screen at any size.
      const width = place.w * (tall ? 1 : Math.min(1, 1.78 / stage.aspect));
      const a = stage.ground(rest, place.x, place.y), b = stage.ground(rest, place.x + width, place.y);
      let size = (b.x - a.x) / em;
      const tilt = 0.98 / Math.sin(rest.pitch * RAD);
      if (!tall && !shot.front && !this.still) size *= this.beside(s, a, size, tilt);
      const long = size * tilt;
      s.words.children.forEach((m, k) => {
        m.scale.set(size, 1, long);
        m.position.set(0, 0, -(s.title.length - 1 - k) * long * 0.86);
      });
      s.words.position.set(x + a.x, 0, z + a.z);
    });
    // The road out: past the last court there is only green.
    const end = this.stops[this.stops.length - 1];
    this.exit = { ...end.view, z: front + end.view.dist * 0.62, y: 0 };
  }
  private exit!: View;

  /** How far the painted name has to shrink so it doesn't run under the scene. Call straight after stage.ground(). */
  private beside(s: Stop, a: THREE.Vector3, size: number, tilt: number) {
    const box = new THREE.Box3(), p = new THREE.Vector3(), eye = this.stage.camera, things: number[][] = [];
    const home = s.piece.group.position.clone();
    s.piece.group.position.set(0, 0, 0);
    s.piece.group.updateMatrixWorld(true);
    s.piece.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh) || !o.visible || (!o.castShadow && o.renderOrder >= 0)) return; // skips effects such as gusts of wind
      box.setFromObject(o);
      const seen = [Infinity, Infinity, -Infinity];
      for (let i = 0; i < 8; i++) {
        p.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(eye);
        seen[0] = Math.min(seen[0], p.x); seen[1] = Math.min(seen[1], p.y); seen[2] = Math.max(seen[2], p.y);
      }
      things.push(seen);
    });
    s.piece.group.position.copy(home);
    const fits = (k: number) => s.title.every((l, i) => {
      const w = size * k, long = w * tilt, base = a.z - (s.title.length - 1 - i) * long * 0.86;
      const low = p.set(a.x + (l.width / 100) * w, 0, base).project(eye).clone(), high = p.set(a.x + (l.width / 100) * w, 0, base - long * 0.74).project(eye);
      const right = Math.max(low.x, high.x) + 0.025;
      return things.every(([x, y0, y1]) => right < x || y1 < low.y || y0 > high.y);
    });
    let k = 1;
    while (k > 0.6 && !fits(k)) k -= 0.03;
    return k;
  }

  /** Draws one frame. `at` is the stop number, with fractions between stops, and `p` is progress at the nearest stop. */
  draw(at: number, p: number, time: number, dt: number) {
    if (this.stage.resize()) this.layout();
    const { stops, stage } = this, n = stops.length;
    const i = clamp(Math.floor(at), 0, n - 1), t = clamp(at - i), e = ease(t);
    const a = stops[i], next = stops[i + 1];
    const to = next?.view ?? (this.travelOut ? this.exit : a.view);
    const v = (this.view = blend(a.view, to, e));
    v.dist *= 1 + 0.3 * Math.sin(Math.PI * e);
    const turn = (t > 0.5 ? 0 : p) - 0.35;
    v.yaw = mix((t > 0.5 ? -0.35 : turn) * 9, 0, Math.sin(Math.PI * t)) + this.lean.x * 2.4;
    v.pitch += this.lean.y * 1.6;
    v.sunTurn += this.opening * 70;
    v.sunRise -= this.opening * 16;
    v.dist *= 1 - 0.05 * (t > 0.5 ? 0 : p);

    stops.forEach((s, k) => {
      const near = Math.abs(at - k) < (this.still ? 0.5 : 1.02);
      s.piece.group.visible = near;
      if (near) s.piece.update?.({ time, dt, p: k < i ? 1 : k === i ? p : 0, here: Math.abs(at - k) < 0.06, spot: this.spot.copy(this.ball.position).sub(s.origin), hits: k === Math.round(at) ? this.hits : 0 });
    });

    // The ball waits at each stop and bounces across to the next one.
    const place = (s: Stop) => s.left ?? s.piece.ball ?? s.rest;
    // A ball caught in the air falls while it travels, and once it lands on another court it has moved on.
    for (const s of stops) if (s.left) { if (Math.abs(at - stops.indexOf(s)) >= 1) s.left = null; else if (!this.hit) s.left.y = chase(s.left.y, 0, 5, dt); }
    const from = this.last.copy(a.origin).add(place(a));
    const r = this.ball.userData.r as number;
    if (this.hit) this.ball.position.copy(this.hit);
    else if (t > 0 && (next || this.travelOut)) {
      const goal = next ? next.origin.clone().add(place(next)) : new THREE.Vector3(this.exit.x, 0, this.exit.z - 1);
      const hops = [[0, 0.52, 5.4], [0.52, 0.84, 2.6], [0.84, 1, 0.9]];
      const [s0, s1, high] = hops.find(([, b]) => e <= b) ?? hops[2];
      const u = (e - s0) / (s1 - s0);
      this.ball.position.set(mix(from.x, goal.x, e), mix(from.y, goal.y, e) + r + 4 * high * u * (1 - u), mix(from.z, goal.z, e));
      this.ball.rotation.set(e * 16, e * 5, 0);
    } else this.ball.position.set(from.x, from.y + r, from.z);

    stage.bounce(this.mixed.copy(a.ground).lerp(next?.ground ?? a.ground, e));
    stage.look(v);
    stage.render(dt);
  }

  /** The spot on the ground under a point on screen, for the last frame drawn. */
  under(nx: number, ny: number) { return this.stage.ground(this.view, nx, ny); }
}
