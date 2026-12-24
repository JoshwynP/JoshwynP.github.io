// The home page scroll. One set of tiles is rearranged into a picture for each layer.
import { layers } from '../data/layers';
import { schedule } from './edf';
import { bird, cellRect, cells, drawPackage, drawSlowestPath, ownerColours, read } from './tiles';

interface Tile {
  x: number; y: number; w: number; h: number; // centre and size inside a unit square
  c: number[]; // red, green, blue
  a: number; // opacity
  o: number; // when it lights up within its scene
  spare?: boolean; // hidden behind another tile, there to keep the count equal
}
const COUNT = cells.length;

let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const tile = (x: number, y: number, w: number, h: number, c: string, a = 1, o = 0): Tile => ({ x, y, w, h, c: c.split(',').map(Number), a, o });

/** Pads or thins a picture to exactly COUNT tiles, sorted so neighbours stay near each other. */
function fit(t: Tile[]): Tile[] {
  while (t.length > COUNT) t.splice(Math.floor(random() * t.length), 1);
  t.sort((p, q) => p.x - q.x || p.y - q.y);
  return Array.from({ length: COUNT }, (_, i) => {
    const k = Math.floor((i * t.length) / COUNT);
    const again = i > 0 && Math.floor(((i - 1) * t.length) / COUNT) === k;
    return again ? { ...t[k], a: 0, spare: true } : t[k];
  });
}

const BLUE = '47,107,230', GREEN = '22,160,122', AMBER = '240,150,30', WHITE = '255,255,255', DARK = '24,30,38';

/** Layer 1: a tablet showing a vehicle inspection screen. */
function tablet() {
  const W = 78, H = 55;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d', { willReadFrequently: true })!;
  const box = (x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = `rgb(${c})`; g.fillRect(x, y, w, h); };
  box(0, 0, W, H, DARK);
  box(3, 3, 72, 49, '222,231,246');
  box(3, 3, 72, 7, BLUE);
  box(6, 5, 18, 3, WHITE);
  box(66, 5, 6, 3, WHITE);
  box(6, 14, 26, 34, WHITE); // the truck
  box(9, 24, 14, 12, BLUE);
  box(24, 28, 6, 8, '22,60,140');
  box(25, 29, 3, 3, '190,220,255');
  box(11, 36, 4, 4, DARK);
  box(24, 36, 4, 4, DARK);
  box(8, 40, 22, 1, '150,165,185');
  [20, 14, 23, 17, 11].forEach((w, i) => { // the checklist
    box(35, 14 + i * 7, 37, 5, WHITE);
    box(37, 15 + i * 7, 3, 3, i === 3 ? AMBER : GREEN);
    box(43, 16 + i * 7, w, 1, '90,105,125');
  });
  const d = g.getImageData(0, 0, W, H).data, s = 1 / W, t: Tile[] = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    t.push(tile((x + 0.5) * s, (1 - H * s) / 2 + (y + 0.5) * s, s * 0.86, s * 0.86, `${d[i]},${d[i + 1]},${d[i + 2]}`));
  }
  return fit(t);
}

/** Layer 2: records streaming through a pipeline. */
function streams() {
  const colours = [BLUE, GREEN, AMBER, '20,60,150'], t: Tile[] = [];
  for (let r = 0; r < 30; r++) for (let i = 0; i < 144; i++) {
    if (random() < 0.16) continue;
    const u = i / 143, spread = r / 29 - 0.5;
    const y = 0.5 + spread * (0.95 - 0.75 * Math.exp(-((u - 0.55) ** 2) * 22)) + Math.sin(u * 7 + r * 0.35) * 0.018;
    t.push(tile(u, y, 0.0055, 0.0065, colours[(r * 7 + (i >> 4) * 3) % 4]));
  }
  return fit(t);
}

/** Layer 3: records being recovered, in shuffled order. */
function records() {
  const n = 44 * 45, order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return fit(order.map((o, i) => tile(((i % 44) + 1.5) / 46, (Math.floor(i / 44) + 1) / 46, 0.0165, 0.0165, WHITE, 1, o / n)));
}

/** Layer 4: a real earliest-deadline-first schedule. The last row is the idle task. */
function timeline() {
  const colours = ['255,214,102', '255,140,120', '130,220,190', '150,190,255', '225,232,245'], t: Tile[] = [];
  const { slots } = schedule([{ period: 10, run: 2 }, { period: 15, run: 4 }, { period: 30, run: 7 }, { period: 45, run: 6 }], 90);
  for (let r = 0; r < 5; r++) for (let x = 0; x < 90; x++) for (let y = 0; y < 9; y++) {
    const on = (slots[x] < 0 ? 4 : slots[x]) === r;
    if (on || y === 4) t.push(tile((x + 0.5) / 90, 0.08 + r * 0.18 + y * 0.0125, 0.0095, on ? 0.0108 : 0.002, colours[r], on ? 1 : 0.45, x / 90));
  }
  return fit(t);
}

/** Layer 5: an attention map, where each word looks back at the ones before it. */
function attention() {
  const n = 64, t: Tile[] = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = x > y ? 0.05 : Math.min(1, 0.12 + 0.9 * Math.exp(-(y - x) / 4) + (x % 11 === 3 ? 0.5 : 0) * random() + random() * 0.22);
    t.push(tile((x + 0.5) / n, (y + 0.5) / n, 0.0135, 0.0135, `${Math.round(80 + 175 * v)},${Math.round(120 + 110 * v)},255`, 0.16 + 0.84 * v, y / n));
  }
  return fit(t);
}

/** Layer 6: every cell where it was placed on the Chrysalis FPGA. */
const chip = () => fit(cells.map((c) => { const r = cellRect(c); return tile(r.x, r.y, r.w, r.h, ownerColours[c.owner], 1, c.owner); }));

/** Layer 7: the Chrysalis sparrow. */
function sparrow() {
  const s = 1 / bird.bh;
  return fit((bird.bird.match(/.{5}/g) ?? []).map((q) => {
    const b = [...q].map(read);
    return tile(0.5 + (b[0] * 64 + b[1] - bird.bw / 2) * s, (b[2] * 64 + b[3] + 0.5) * s, s * 0.9, s * 0.9, bird.pal[b[4]]);
  }));
}

const smooth = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t));

export function start(story: HTMLElement) {
  const canvas = story.querySelector('canvas')!;
  const g = canvas.getContext('2d')!;
  const scenes = [...story.querySelectorAll<HTMLElement>('[data-scene]')];
  const marks = [...document.querySelectorAll<HTMLAnchorElement>('.depth a')];
  const depth = document.querySelector<HTMLElement>('.depth')!;
  const header = document.querySelector<HTMLElement>('header.site')!;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pictures = [tablet(), streams(), records(), timeline(), attention(), chip(), sparrow()];
  const delay = Float32Array.from({ length: COUNT }, random);
  const last = pictures.length - 1;
  let W = 0, H = 0, box = { x: 0, y: 0, s: 0 }, current = -1, pos = 0, running = false, top = 0, tall = 1;

  // How strongly a tile shows, given how far its scene has progressed.
  const show = (k: number, e: Tile, p: number) => {
    if (e.spare) return 0;
    if (k === 2) return e.o < 0.1 + 0.8 * p ? 1 : 0.2;
    if (k === 3) return e.a * (e.o <= p * 1.05 ? 1 : 0.12);
    if (k === 4) return e.a * (e.o <= p * 1.05 ? 1 : 0.15);
    if (k === 5) return [0, 0.3, 0.55, 0.7, 0.7][e.o] <= p ? 1 : 0.13;
    return e.a;
  };

  function draw() {
    const k = Math.min(last, Math.floor(pos)), f = pos - k;
    const p = calm.matches ? 1 : smooth(f / 0.5);
    const m = k === last ? 0 : calm.matches ? (f > 0.8 ? 1 : 0) : (f - 0.62) / 0.38;
    const a = pictures[k], b = pictures[Math.min(last, k + 1)], { x: X, y: Y, s: S } = box;
    g.clearRect(0, 0, W, H);
    const chipShown = k === 5 ? 1 - smooth(m * 2) : k === 4 ? smooth(m * 2 - 1) : 0;
    if (chipShown > 0) { g.globalAlpha = chipShown; drawPackage(g, X, Y, S); }
    for (let i = 0; i < COUNT; i++) {
      const u = a[i], v = b[i];
      if (m <= 0) {
        const alpha = show(k, u, p);
        if (alpha < 0.01) continue;
        g.globalAlpha = alpha;
        g.fillStyle = `rgb(${u.c})`;
        g.fillRect(X + (u.x - u.w / 2) * S, Y + (u.y - u.h / 2) * S, u.w * S, u.h * S);
        continue;
      }
      const t = smooth(m * 1.5 - delay[i] * 0.5);
      const alpha = show(k, u, 1) * (1 - t) + show(k + 1, v, 0) * t;
      if (alpha < 0.01) continue;
      const w = u.w + (v.w - u.w) * t, h = u.h + (v.h - u.h) * t, arc = Math.sin(t * Math.PI) * 0.06 * (delay[i] - 0.5);
      g.globalAlpha = alpha;
      g.fillStyle = `rgb(${u.c.map((c, j) => Math.round(c + (v.c[j] - c) * t))})`;
      g.fillRect(X + (u.x + (v.x - u.x) * t + arc - w / 2) * S, Y + (u.y + (v.y - u.y) * t - arc - h / 2) * S, w * S, h * S);
    }
    if (k === 5 && p > 0.7) { g.globalAlpha = chipShown; drawSlowestPath(g, X, Y, S, (p - 0.7) / 0.3); }
    g.globalAlpha = 1;

    const scene = Math.min(last, Math.floor(pos + 0.2));
    if (scene !== current) {
      current = scene;
      story.style.setProperty('--bg', layers[scene].bg);
      story.style.setProperty('--ink', layers[scene].ink);
      marks.forEach((l, i) => (i === scene ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current')));
      paintHeader();
    }
  }
  function paintHeader() {
    // The strip hides while the last picture slides under it, then returns on white.
    const end = top + story.offsetHeight, past = scrollY > end - 60;
    header.classList.toggle('leaving', !past && scrollY > end - innerHeight + 40);
    header.classList.toggle('past', past);
    header.style.color = depth.style.color = past ? '' : layers[Math.max(0, current)].ink;
    depth.hidden = scrollY > end - innerHeight + 40;
  }
  const target = () => Math.max(0, Math.min(last + 0.999, (scrollY - top) / tall));
  function tick() {
    const gap = target() - pos;
    pos = calm.matches || Math.abs(gap) < 0.0006 ? target() : pos + gap * 0.16;
    draw();
    if (Math.abs(target() - pos) > 1e-5) requestAnimationFrame(tick);
    else running = false;
  }
  const wake = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
  function measure() {
    const r = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * r;
    canvas.height = H * r;
    g.setTransform(r, 0, 0, r, 0, 0);
    const narrow = W <= 760, s = narrow ? Math.min(W - 32, H * 0.48) : Math.min(W * 0.46, H * 0.8);
    box = narrow ? { x: (W - s) / 2, y: 66, s } : { x: W - s - Math.max(W * 0.045, 136), y: (H - s) / 2 + 16, s };
    top = story.getBoundingClientRect().top + scrollY;
    tall = scenes[0].offsetHeight;
    paintHeader();
    wake();
  }
  pos = 0;
  addEventListener('scroll', () => { paintHeader(); wake(); }, { passive: true });
  new ResizeObserver(measure).observe(canvas);
  measure();
  pos = target();
  story.classList.add('ready');
}
