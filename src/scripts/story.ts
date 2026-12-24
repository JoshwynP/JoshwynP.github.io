// The home page opening. Each scene is pinned while it plays, and scrolling drives what happens inside it.
import { cellRect, cells, drawPackage, ownerColours } from './tiles';

const clamp = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t); };
const part = (p: number, from: number, to: number) => smooth((p - from) / (to - from));

// Where things are in the board render, in its own pixels.
const BOARD = { x: 884, y: 588, w: 1350, h: 1090, outline: [[438, 44], [1557, 326], [1553, 334], [1329, 1133], [210, 851]] };
const FPGA = { x: 951, y: 355, side: 98, tilt: (14.15 * Math.PI) / 180 };

function chipScene(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!;
  const board = new Image();
  let W = 0, H = 0, last = 0;

  function draw(p: number) {
    last = p;
    const narrow = W <= 760;
    const X = narrow ? W / 2 : W * 0.71, Y = narrow ? H * 0.33 : H * 0.52; // centre of the picture
    const size = narrow ? Math.min(W * 0.86, H * 0.46) : Math.min(W * 0.44, H * 0.74); // of the finished chip
    g.clearRect(0, 0, W, H);

    const zoom = part(p, 0.2, 0.62), light = part(p, 0.52, 0.64);
    if (board.complete && board.naturalWidth && light < 1) {
      const k = board.naturalWidth / 1768;
      const from = narrow ? (W * 1.02) / BOARD.w : Math.min((W * 0.52) / BOARD.w, (H * 0.86) / BOARD.h), to = (size * 0.82) / FPGA.side;
      const s = from * (to / from) ** zoom;
      const w = (1 / from - 1 / s) / (1 / from - 1 / to); // keeps the chip moving steadily toward the centre
      const cx = BOARD.x + (FPGA.x - BOARD.x) * w, cy = BOARD.y + (FPGA.y - BOARD.y) * w;
      g.save();
      g.globalAlpha = 1 - light;
      g.translate(X, Y);
      g.rotate(-FPGA.tilt * zoom);
      g.scale(s, s);
      g.translate(-cx, -cy);
      g.beginPath();
      BOARD.outline.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y));
      g.clip();
      g.scale(1 / k, 1 / k);
      g.drawImage(board, 0, 0);
      g.restore();
    }
    if (light > 0) {
      const x = X - size / 2, y = Y - size / 2;
      g.globalAlpha = light;
      drawPackage(g, x, y, size);
      const on = [0.6, 0.69, 0.77, 0.82, 0.82].map((at) => 0.14 + 0.86 * part(p, at, at + 0.08));
      for (const c of cells) {
        const r = cellRect(c);
        g.globalAlpha = light * on[c.owner];
        g.fillStyle = `rgb(${ownerColours[c.owner]})`;
        g.fillRect(x + (r.x - r.w / 2) * size, y + (r.y - r.h / 2) * size, r.w * size, r.h * size);
      }
      g.globalAlpha = 1;
    }
  }
  function measure() {
    const r = Math.min(devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * r;
    canvas.height = H * r;
    g.setTransform(r, 0, 0, r, 0, 0);
    draw(last);
  }
  board.onload = () => draw(last);
  board.src = canvas.dataset.board!;
  return { draw, measure };
}

/** The finished chip on its own, for people who prefer less motion. */
function stillChip(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d')!, S = canvas.clientWidth, r = Math.min(devicePixelRatio || 1, 2);
  canvas.width = canvas.height = S * r;
  g.setTransform(r, 0, 0, r, 0, 0);
  drawPackage(g, 0, 0, S);
  for (const c of cells) {
    const q = cellRect(c);
    g.fillStyle = `rgb(${ownerColours[c.owner]})`;
    g.fillRect((q.x - q.w / 2) * S, (q.y - q.h / 2) * S, q.w * S, q.h * S);
  }
}

export function start(story: HTMLElement) {
  const header = document.querySelector<HTMLElement>('header.site')!;
  const canvas = story.querySelector('canvas')!;
  const paintHeader = () => {
    const past = scrollY > story.offsetHeight - 60;
    header.classList.toggle('past', past);
    header.style.color = past ? '' : '#fff';
  };
  if (!document.documentElement.classList.contains('live')) {
    new ResizeObserver(() => stillChip(canvas)).observe(canvas);
    addEventListener('scroll', paintHeader, { passive: true });
    paintHeader();
    return;
  }

  const chip = chipScene(canvas);
  const levels = [...story.querySelectorAll('.levels img')];
  const scenes = [...story.querySelectorAll<HTMLElement>('[data-scene]')].map((el) => ({
    el, words: [...el.querySelectorAll<HTMLElement>('.words')], top: 0, run: 1,
  }));
  let pos = scrollY, running = false, view = innerHeight;

  function draw() {
    scenes.forEach(({ el, words, top, run }, i) => {
      if (pos < top - view || pos > top + run + view) return; // off screen
      const p = clamp((pos - top) / run);
      el.style.setProperty('--p', p.toFixed(4));
      for (const w of words) w.classList.toggle('off', p < Number(w.dataset.from ?? 0) || p >= Number(w.dataset.until ?? 2));
      if (i === 0) el.style.setProperty('--out', clamp((pos - top) / view).toFixed(4));
      if (i === 1) levels.forEach((l, k) => l.classList.toggle('on', k === Math.min(levels.length - 1, Math.floor(p * levels.length))));
      if (i === 2) el.style.setProperty('--wipe', part(p, 0.28, 0.72).toFixed(4));
      if (i === 3) chip.draw(p);
    });
  }
  // Ease toward the real scroll position so a mouse wheel doesn't make the pictures jump.
  function tick() {
    const gap = scrollY - pos;
    pos = Math.abs(gap) < 0.5 || Math.abs(gap) > view * 3 ? scrollY : pos + gap * 0.2;
    draw();
    if (pos !== scrollY) requestAnimationFrame(tick);
    else running = false;
  }
  const wake = () => { if (!running) { running = true; requestAnimationFrame(tick); } };
  function measure() {
    view = canvas.clientHeight;
    scenes.forEach((s, i) => {
      s.top = s.el.getBoundingClientRect().top + scrollY;
      // Every scene but the last stays put for one more screen while the next slides over it.
      s.run = Math.max(1, s.el.offsetHeight - view * (i < scenes.length - 1 ? 2 : 1));
    });
    chip.measure();
    paintHeader();
    draw();
  }
  addEventListener('scroll', () => { paintHeader(); wake(); }, { passive: true });
  // Tabbing to a link scrolls to the moment its caption is on screen.
  story.addEventListener('focusin', (e) => {
    const words = (e.target as HTMLElement).closest<HTMLElement>('.words');
    const scene = scenes.find((s) => words && s.words.includes(words));
    if (!words || !scene || !words.classList.contains('off') && pos >= scene.top && pos <= scene.top + scene.run) return;
    scrollTo({ top: scene.top + scene.run * (Number(words.dataset.from ?? 0) + 0.25), behavior: 'instant' });
  });
  new ResizeObserver(measure).observe(canvas);
  measure();
}
