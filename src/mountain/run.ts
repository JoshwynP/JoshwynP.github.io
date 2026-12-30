import * as THREE from 'three';
import { Stage, type Quality } from './stage';
import { makeSkier } from './skier';
import { bend, line, makeTrack, slant, Spray } from './snow';
import { hero, stops as places } from './stops';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const RAD = Math.PI / 180;

interface View { az: number; d: number; h: number; yaw: number; pitch: number; fov: number; low: number }

/** Runs the mountain: scrolling moves the skier, the camera follows, and each stop's label hangs from its peak. */
export class Run {
  private stage: Stage;
  private skier!: Awaited<ReturnType<typeof makeSkier>>;
  private track!: ReturnType<typeof makeTrack>;
  private spray!: Spray;
  private views: View[] = [];
  private marks: number[] = [];
  private s = 0; private speed = 0; private facing = 0; private seen = 0; private lean = 0; private stride = 0; private yaw = NaN; private up = new THREE.Vector3(0, 1, 0);
  private look = { x: 0, y: 0, tx: 0, ty: 0 };
  private w = 1; private h = 1; private last = 0; private quiet = 0; private slow = 0; private ratio: number;
  private at = new THREE.Vector3();
  private sections: HTMLElement[]; private flags: (HTMLElement | null)[];
  private widths: number[] = []; private edge = 0;
  private raf = 0; private frozen = false;
  onMove?: (s: number, height: number, index: number) => void;

  constructor(private canvas: HTMLCanvasElement, quality: Quality, root: HTMLElement) {
    this.stage = new Stage(canvas, quality);
    this.ratio = quality.pixels;
    this.sections = [...root.querySelectorAll<HTMLElement>('[data-stop]')];
    this.flags = this.sections.map((e) => e.querySelector<HTMLElement>('[data-flag]'));
  }

  async start(base: string, onProgress: (p: number) => void) {
    const [, skier] = await Promise.all([this.stage.load(base, (p) => onProgress(p * 0.95)), makeSkier(base, this.stage.shared)]);
    const { course, scene, casters, shared } = this.stage;
    this.skier = skier;
    this.track = makeTrack(course, shared);
    this.spray = new Spray(shared);
    scene.add(skier.mesh, this.track.mesh, this.spray.points);
    casters.add(skier.caster);
    this.marks = this.sections.map((e) => (e.dataset.stop === 'top' ? 0 : places[e.dataset.stop!].s));
    this.measure();
    this.s = this.seen = this.target();
    addEventListener('resize', () => { this.measure(); this.wake(); });
    addEventListener('scroll', () => this.wake(), { passive: true });
    if (matchMedia('(hover: hover)').matches) addEventListener('pointermove', (e) => {
      this.look.tx = e.clientX / this.w - 0.5; this.look.ty = e.clientY / this.h - 0.5; this.wake();
    }, { passive: true });
    document.addEventListener('visibilitychange', () => { this.last = 0; this.wake(); });
    this.canvas.addEventListener('webglcontextlost', () => document.documentElement.classList.remove('live', 'running'));
    this.step(1 / 60, true);
    onProgress(1);
    this.wake();
  }

  /** How far down the run the page is scrolled to. Slow beside each stop, quick between them. */
  private target() {
    const y = scrollY, tops = this.sections.map((e) => e.offsetTop), n = tops.length;
    let i = 0;
    while (i < n - 1 && y >= tops[i + 1]) i++;
    if (i === n - 1) return this.marks[i] + clamp((y - tops[i]) / this.h, 0, 1) * 12;
    const f = clamp((y - tops[i]) / (tops[i + 1] - tops[i]), 0, 1), dwell = 0.22, creep = i ? 14 : 0;
    const a = this.marks[i], b = this.marks[i + 1];
    if (f < dwell) return a + (f / dwell) * creep;
    const t = (f - dwell) / (1 - dwell), e = t * t * (3 - 2 * t);
    return lerp(a + creep, b, lerp(t, e, 0.72));
  }

  private measure() {
    this.w = innerWidth; this.h = this.canvas.clientHeight || innerHeight;
    this.stage.resize(this.w, this.h, this.ratio);
    const { course } = this.stage, tall = this.w / this.h < 0.85, p = new THREE.Vector3(), eye = new THREE.Vector3();
    // The part of the screen the picture is composed in. Text takes the rest.
    const wide = this.w > 900 && !tall;
    this.edge = parseFloat(getComputedStyle(this.sections[0].querySelector('h1')!.parentElement!).paddingLeft) || 0;
    this.widths = this.flags.map((e) => (wide && e ? (e.firstElementChild as HTMLElement).offsetWidth : 0));
    const cx = wide ? 0.13 : 0, cy = tall ? 0.20 : 0;
    this.stage.camera.setViewOffset(this.w, this.h, -cx * this.w, cy * this.h, this.w, this.h);
    this.views = this.sections.map((e, i) => {
      const id = e.dataset.stop!, s = this.marks[i], first = id === 'top', spec: { peak: [number, number, number]; feet?: number; py?: number; turn?: number } = first ? { ...hero, peak: hero.look } : places[id];
      course.point(s, line(s), 0, p);
      const [X, Y, Z] = spec.peak, az = Math.atan2(X - p.x, -(Z - p.z)) + (spec.turn ?? 0) * RAD, aspect = this.w / this.h;
      // Find the camera spot that puts the peak high in the picture and the skier's boots low in it.
      const words = first ? e.querySelector('h1')! : this.flags[i]!.firstElementChild as HTMLElement, box = first ? e.querySelector<HTMLElement>('.card')! : e.querySelector<HTMLElement>('.panel')!;
      const pole = parseFloat(getComputedStyle(words).bottom) || 0, bar = tall ? 62 : 72;
      // Where the peak has to be for its name to clear the menu, and on phones where the boots have to be to clear the text.
      const peakAt = first ? words.getBoundingClientRect().bottom + 40 : bar + words.offsetHeight + pole, feetAt = innerHeight - 62 - box.offsetHeight - 36;
      const share = (y: number) => 1 - 2 * (y / this.h + cy);
      const py = tall ? share(peakAt) : Math.min(spec.py ?? 0.38, share(peakAt)), feet = tall ? Math.min(share(feetAt), py - 0.24) : spec.feet ?? -0.56, want = tall ? 60 : 50;
      let best = Infinity, view: View = { az, d: 13, h: 2, yaw: az, pitch: 0, fov: 50, low: 0.58 };
      for (let turn = tall || first ? 0 : -16; turn <= (tall || first ? 0 : 20); turn += 4) for (let d = 11; d <= 25; d += 2) {
        const from = az + turn * RAD;
        this.eye(p, s, from, d, -99, eye);
        const lowest = eye.y - p.y;
        for (let h = lowest; h < lowest + 7; h += 0.5) {
          const flat = Math.hypot(X - eye.x, Z - eye.z), high = Math.atan2(Y - p.y - h - (flat * flat) / 12742000, flat), low = Math.atan2(-h, d), T = Math.tan(high - low);
          if (high - low < 0.05) continue;
          const f = -feet, a = (2 * T) / (py + f + Math.sqrt(Math.max((py + f) ** 2 + 4 * T * T * py * f, 0)));
          const fov = (2 * Math.atan(a)) / RAD, size = 1.8 / (Math.hypot(d, h) * a); // how tall the skier looks, as a share of half the picture
          let cost = Math.abs(fov - want) / 9 + Math.abs(size - 0.27) * 9 + Math.abs(turn - 4) * 0.035;
          cost += Math.max(0, fov - 66) * 0.5 + (fov < 30 ? 5 : 0);
          for (let k = 1; k < 5; k++) { // nothing between the camera and the skier
            const t = k / 5;
            if (course.under(lerp(eye.x, p.x, t), lerp(eye.z, p.z, t), s) > p.y + lerp(h, 0.35, t)) cost += 4;
          }
          if (cost < best) {
            best = cost;
            const px = first ? 0.02 : tall ? 0 : -0.06;
            view = { az: from, d, h, fov, low: 0.02 - feet, pitch: high - Math.atan(py * a), yaw: Math.atan2(X - eye.x, -(Z - eye.z)) - Math.atan(a * aspect * px) };
          }
        }
      }
      return view;
    });
    // Turn the short way round from each stop to the next.
    for (let i = 1; i < this.views.length; i++) {
      const v = this.views[i];
      v.az += Math.round((this.views[i - 1].az - v.az) / (2 * Math.PI)) * 2 * Math.PI;
      v.yaw += Math.round((v.az - v.yaw) / (2 * Math.PI)) * 2 * Math.PI;
    }
  }

  private eye(p: THREE.Vector3, s: number, az: number, d: number, h: number, out: THREE.Vector3) {
    const x = p.x - Math.sin(az) * d, z = p.z + Math.cos(az) * d;
    // Clear of the ground here and just around, so the camera never clips a rise.
    let g = -1e9;
    for (const [a, b] of [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]) g = Math.max(g, this.stage.course.under(x + a, z + b, s));
    return out.set(x, Math.max(g + 1.25, p.y + h), z);
  }

  private step(dt: number, still = false) {
    const { course, camera, shared, info } = this.stage, goal = this.target(), was = this.s;
    if (still) this.s = goal;
    else {
      // ease towards where the page is
      const k = 1 - Math.exp(-dt * 4.6);
      this.s += (goal - this.s) * k;
      if (Math.abs(goal - this.s) < 0.02) this.s = goal;
    }
    const s = this.s, v = still ? 0 : (s - was) / dt;
    this.speed = lerp(this.speed, v, still ? 1 : 1 - Math.exp(-dt * 7));
    const pace = Math.abs(this.speed), moving = smoothstep(pace, 0.6, 5);
    const up = this.speed < -0.4 ? 1 : this.speed > 0.4 ? 0 : this.facing > 0.5 ? 1 : 0;
    this.facing = lerp(this.facing, up, 1 - Math.exp(-dt * 6));

    // --- skier ---
    const side = line(s), t = slant(s), c = course.at(s), p = course.point(s, side, 0, this.at);
    let fx = c.dx - c.dz * t, fz = c.dz + c.dx * t;
    const l = Math.hypot(fx, fz); fx /= l; fz /= l;
    const i = this.index(s), view = this.blend(s, i);
    // standing, they turn to look at the peak
    const travel = Math.atan2(fx, -fz) + this.facing * Math.PI, rest = view.yaw + 0.42;
    const go = moving > 0.02 ? travel : rest;
    const aim = still ? rest : go;
    if (Number.isNaN(this.yaw) || still) this.yaw = aim;
    const gap = Math.atan2(Math.sin(aim - this.yaw), Math.cos(aim - this.yaw));
    this.yaw += gap * (1 - Math.exp(-dt * (moving > 0.02 ? 9 : 2.6)));
    const f = new THREE.Vector3(Math.sin(this.yaw), 0, -Math.cos(this.yaw)), r = new THREE.Vector3(-f.z, 0, f.x);
    const hgt = (x: number, z: number) => course.under(x, z, s);
    const ahead = (hgt(p.x + f.x, p.z + f.z) - hgt(p.x - f.x, p.z - f.z)) / 2, across = (hgt(p.x + r.x, p.z + r.z) - hgt(p.x - r.x, p.z - r.z)) / 2;
    const n = new THREE.Vector3(-(f.x * ahead + r.x * across), 1, -(f.z * ahead + r.z * across)).normalize();
    this.up.lerp(n, still ? 1 : 1 - Math.exp(-dt * 10)).normalize();
    const down = 1 - this.facing;
    this.lean = lerp(this.lean, moving * down * clamp(-bend(s) / 0.058, -1, 1), still ? 1 : 1 - Math.exp(-dt * 9));
    const forward = f.clone().addScaledVector(this.up, -f.dot(this.up)).normalize(), left = new THREE.Vector3().crossVectors(this.up, forward);
    const tilt = this.lean * 0.24, topple = this.up.clone().multiplyScalar(Math.cos(tilt)).addScaledVector(left, Math.sin(tilt));
    // legs follow the slope, but a standing body stays closer to upright
    const body = topple.lerp(new THREE.Vector3(0, 1, 0), 0.35 * (1 - moving)).normalize();
    left.crossVectors(body, forward).normalize();
    const face = new THREE.Vector3().crossVectors(left, body);
    const m = this.skier.mesh.matrix.makeBasis(left, body, face).setPosition(p);
    m.elements[13] -= 0.02;
    this.skier.mesh.matrixAutoUpdate = false;
    this.skier.mesh.matrixWorld.copy(m); this.skier.caster.matrixWorld.copy(m);
    this.stride += clamp(pace, 0, 7) * dt * 0.95;
    const W = this.skier.weights, step = Math.sin(this.stride * 1.7) * 0.5 + 0.5, climb = moving * this.facing, ski = moving * down, a = Math.abs(this.lean);
    W[0] = ski * (1 - a); W[1] = ski * Math.max(this.lean, 0); W[2] = ski * Math.max(-this.lean, 0); W[3] = 1 - moving; W[4] = climb * step; W[5] = climb * (1 - step);
    const sum = W.reduce((x, y) => x + y, 0); for (let k = 0; k < 6; k++) W[k] /= sum;
    this.seen = Math.max(this.seen, s);
    this.track.reach.value = this.seen;
    if (!still) this.spray.update(dt, p, forward, r.clone().multiplyScalar(Math.sign(this.lean) || 1), ski * smoothstep(a, 0.18, 0.8) * smoothstep(pace, 4, 26), Math.min(pace, 16) * down, this.h * this.stage.renderer.getPixelRatio(), camera.fov);

    // --- camera ---
    const air = smoothstep(pace, 170, 620), e = new THREE.Vector3();
    this.eye(p, s, view.az, view.d * (1 + air * 1.6), view.h + air * 13, e);
    this.look.x = lerp(this.look.x, this.look.tx, 1 - Math.exp(-dt * 3)); this.look.y = lerp(this.look.y, this.look.ty, 1 - Math.exp(-dt * 3));
    let yaw = view.yaw + this.look.x * 0.045, pitch = view.pitch - this.look.y * 0.022;
    // Never lose the skier, however fast they go.
    const ty = Math.tan((view.fov * RAD) / 2), away = Math.hypot(p.x - e.x, p.z - e.z), off = Math.atan2(p.x - e.x, -(p.z - e.z)) - yaw, turn = Math.atan2(Math.sin(off), Math.cos(off));
    const widest = Math.atan(ty * camera.aspect * (camera.aspect < 0.85 ? 0.6 : 0.5));
    pitch = Math.min(pitch, Math.atan2(p.y - e.y, away) + Math.atan(ty * view.low));
    if (Math.abs(turn) > widest) yaw += turn - Math.sign(turn) * widest;
    camera.position.copy(e);
    camera.lookAt(e.x + Math.sin(yaw) * Math.cos(pitch), e.y + Math.sin(pitch), e.z - Math.cos(yaw) * Math.cos(pitch));
    if (camera.fov !== view.fov) { camera.fov = view.fov; camera.updateProjectionMatrix(); }
    shared.uTime.value += dt;
    this.stage.render(p, 110);
    this.label(i);
    this.onMove?.(s, p.y, i);
    void info;
    return Math.abs(goal - s) + pace * 0.1 + Math.abs(this.look.x - this.look.tx) * 20 + Math.abs(gap) * (moving > 0.02 ? 0 : 1);
  }

  private index(s: number) {
    let i = 0;
    while (i < this.marks.length - 1 && s >= this.marks[i + 1] - 1e-3) i++;
    return i;
  }

  private blend(s: number, i: number): View {
    const a = this.views[i], b = this.views[Math.min(i + 1, this.views.length - 1)], from = this.marks[i] + (i ? 14 : 0), to = this.marks[i + 1] ?? from + 1;
    const t = clamp((s - from) / (to - from), 0, 1), e = t * t * t * (t * (t * 6 - 15) + 10), mid = Math.sin(e * Math.PI) ** 2, swing = Math.min(Math.abs(b.az - a.az) / 1.5, 1);
    const mix = (k: keyof View) => lerp(a[k], b[k], e);
    return { az: mix('az'), yaw: mix('yaw'), pitch: mix('pitch') - mid * (0.13 + 0.06 * swing), fov: mix('fov'), low: mix('low'), d: mix('d') + mid * (5 + swing * 9), h: mix('h') + mid * (1.8 + swing * 4.5) };
  }

  /** Fade each stop's words in and out, and hang its name from its peak. */
  private label(i: number) {
    const v = new THREE.Vector3(), cam = this.stage.camera;
    this.sections.forEach((e, k) => {
      const from = this.marks[k], past = this.s - from;
      let on = k === 0 ? 1 - smoothstep(this.s, 6, 60) : smoothstep(past, -58, -10) * (k === this.sections.length - 1 ? 1 : 1 - smoothstep(past, 26, 80));
      if (Math.abs(this.speed) > 420) on = 0;
      const style = e.style;
      style.setProperty('--on', on.toFixed(3));
      e.classList.toggle('here', on > 0.5);
      const flag = this.flags[k];
      if (!flag || on <= 0) return;
      const [x, y, z] = places[e.dataset.stop!].peak, d = cam.position;
      v.set(x, y - ((x - d.x) ** 2 + (z - d.z) ** 2) / 12742000, z).project(cam);
      const left = (v.x * 0.5 + 0.5) * this.w, room = this.widths[k] ? Math.min(0, this.w - this.edge - left - this.widths[k]) : 0;
      flag.style.transform = `translate(${left.toFixed(1)}px, ${((0.5 - v.y * 0.5) * this.h).toFixed(1)}px)`;
      flag.style.setProperty('--room', `${room.toFixed(1)}px`);
    });
    void i;
  }

  wake() { this.quiet = 0; if (!this.raf && !this.frozen && !document.hidden) this.raf = requestAnimationFrame(this.tick); }

  private tick = (now: number) => {
    this.raf = 0;
    if (document.hidden || this.frozen) return;
    const real = this.last ? (now - this.last) / 1000 : 1 / 60;
    this.last = now;
    const rest = this.step(clamp(real, 0.001, 0.1));
    // Drop the resolution a little if this computer can't keep up.
    this.slow = real > 0.026 && real < 0.5 ? this.slow + 1 : Math.max(0, this.slow - 0.5);
    if (this.slow > 24 && this.ratio > 0.7) {
      this.ratio = Math.max(0.7, Math.min(this.ratio, devicePixelRatio) * 0.8); this.slow = 0;
      this.stage.resize(this.w, this.h, this.ratio);
    }
    // Stop drawing when nothing is moving.
    this.quiet = rest < 0.03 ? this.quiet + real : 0;
    if (this.quiet < 2.2) this.raf = requestAnimationFrame(this.tick); else this.last = 0;
  };

  /** For taking pictures: go straight to a place and draw it once. */
  still(s: number, moving = false) {
    this.frozen = true;
    const target = this.target, render = this.stage.render;
    if (moving) {
      this.stage.render = () => {};
      for (let k = 40; k >= 0; k--) { this.target = () => s - k * 0.45; this.s = s - (k + 1) * 0.45; this.speed = 27; this.step(1 / 60); }
      this.stage.render = render;
    } else { this.target = () => s; this.step(1 / 60, true); }
    this.target = target;
    this.stage.render(this.at, 110);
  }
}
