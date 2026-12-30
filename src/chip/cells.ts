// Draws the silicon. Each block's layout comes from the work it stands for: Chrysalis is its real
// placed design, BERT is a multiplier array, the kernel runs a real schedule, and so on.
import { cells as placed } from '../scripts/tiles';
import { schedule } from '../scripts/edf';
import { blocks, pads, type Rect } from './floorplan';

/** What a cell is made of. The numbers match the film thicknesses in die.ts. */
export const LOGIC = 0, MEMORY = 1, MACRO = 2, METAL = 3, GOLD = 4, DARK = 5;

function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

class Pen {
  shape: number[] = []; // x, y, w, h
  info: number[] = []; // height, material, phase, block
  tint: number[] = [];
  block = -1;
  rnd = random(1);
  /** A cell that takes part in its block's activity has a phase from 0 to 1. Others have -1. */
  box(x: number, y: number, w: number, h: number, z: number, kind: number, phase = -1, tint = 0) {
    this.shape.push(x, y, w, h);
    this.info.push(z, kind, phase, this.block);
    this.tint.push(tint);
  }
  /** Rows of standard cells, clumped the way a placer leaves them. */
  logic(r: Rect, { density = 0.9, row = 0.5, phase = -1 as number | ((x: number, y: number) => number) } = {}) {
    const { rnd } = this, a = rnd() * 9, b = rnd() * 9;
    const rows = Math.max(1, Math.round(r.h / row)), h = r.h / rows;
    for (let i = 0; i < rows; i++) {
      for (let x = r.x; x < r.x + r.w - 0.15;) {
        const w = Math.min(0.3 + rnd() * rnd() * 1.7, r.x + r.w - x), y = r.y + i * h;
        const clump = Math.sin(x * 0.55 + a) * Math.sin(y * 0.6 + b) + 0.5 * Math.sin(x * 1.3 - y * 1.1 + a);
        if (rnd() < density + clump * 0.12) this.box(x, y, w * 0.9, h * 0.78, 0.1 + rnd() * 0.14, LOGIC, typeof phase === 'number' ? phase : phase(x, y), clump * 0.6 + (rnd() - 0.5) * 0.8);
        x += w;
      }
    }
  }
  /** A memory macro: banks of bit cells with a strip of sense amplifiers down the middle. */
  memory(r: Rect, nx: number, ny: number, kind = MEMORY, phase?: (i: number, j: number) => number) {
    const w = r.w / nx, h = r.h / ny, g = Math.min(0.28, w * 0.1, h * 0.1);
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const x = r.x + i * w + g / 2, y = r.y + j * h + g / 2, W = w - g, H = h - g, p = phase?.(i, j) ?? -1;
      const across = W > H, s = 0.12;
      if (across) {
        this.box(x, y, W * (0.5 - s / 2), H, 0.34, kind, p); this.box(x + W * (0.5 + s / 2), y, W * (0.5 - s / 2), H, 0.34, kind, p);
        this.box(x + W * (0.5 - s / 2) + 0.03, y, W * s - 0.06, H, 0.2, METAL);
      } else {
        this.box(x, y, W, H * (0.5 - s / 2), 0.34, kind, p); this.box(x, y + H * (0.5 + s / 2), W, H * (0.5 - s / 2), 0.34, kind, p);
        this.box(x, y + H * (0.5 - s / 2) + 0.03, W, H * s - 0.06, 0.2, METAL);
      }
    }
  }
  /** Parallel wires on an upper layer. */
  wires(r: Rect, n: number, across: boolean, z = 0.42, phase?: (i: number) => number) {
    for (let i = 0; i < n; i++) {
      const s = (across ? r.h : r.w) / n;
      if (across) this.box(r.x, r.y + i * s, r.w, s * 0.5, z, METAL, phase?.(i) ?? -1);
      else this.box(r.x + i * s, r.y, s * 0.5, r.h, z, METAL, phase?.(i) ?? -1);
    }
  }
  /** A square spiral inductor. */
  coil(x: number, y: number, size: number, turns: number, width: number, p0 = 0, p1 = 1) {
    const step = (size / 2 / (turns + 0.9)), z = 0.5;
    for (let t = 0; t < turns; t++) {
      const a = t * step, s = size - 2 * a, p = (k: number) => p0 + ((t * 4 + k) / (turns * 4)) * (p1 - p0);
      this.box(x + a, y + a, s, width, z, GOLD, p(0));
      this.box(x + a + s - width, y + a + width, width, s - 2 * width, z, GOLD, p(1));
      this.box(x + a, y + a + s - width, s, width, z, GOLD, p(2));
      this.box(x + a, y + a + step, width, s - step - width, z, GOLD, p(3));
    }
  }
}

type Layout = (p: Pen, r: Rect) => void;
const sub = (r: Rect, x: number, y: number, w: number, h: number): Rect => ({ x: r.x + x, y: r.y + y, w, h });

const layouts: Record<string, Layout> = {
  // The FPGA build as it was placed, one box per logic cell.
  chrysalis(p, r) {
    const s = r.w / 26;
    for (const c of placed) {
      const x = r.x + c.x * s, y = r.y + (31 - c.y) * s, phase = c.owner === 0 ? (c.x / 26) * 0.7 : c.owner === 1 ? 0.35 + (c.x / 26) * 0.5 : c.owner === 2 ? 0.5 : 0.95;
      if (c.slot === 8) p.box(x + s * 0.1, y + s * 0.1, s * 0.8, s * 0.8, 0.62, c.owner === 2 ? GOLD : MEMORY, phase);
      else p.box(x + s * 0.08, y + ((7 - c.slot) / 8) * s + s * 0.02, s * 0.8, s * 0.1, 0.3, c.owner === 0 ? MACRO : c.owner === 1 ? MEMORY : METAL, phase, (p.rnd() - 0.5) * 0.7);
    }
  },
  // One 27-entry lookup table for each of the model's 24 layers.
  tellme(p, r) {
    const W = r.w / 4, H = 31.4 / 6;
    for (let k = 0; k < 24; k++) {
      const x = r.x + (k % 4) * W + 0.25, y = r.y + Math.floor(k / 4) * H + 0.2, pick = Math.floor(p.rnd() * 27);
      for (let i = 0; i < 27; i++) p.box(x + (i % 3) * 0.98, y + Math.floor(i / 3) * 0.5, 0.82, 0.38, i === pick ? 0.55 : 0.3, i === pick ? GOLD : MACRO, k / 24 + (i === pick ? 0 : 0.012), (p.rnd() - 0.5) * 0.5);
      p.logic({ x: x + 2.98, y, w: 0.56, h: 4.4 }, { row: 0.3 });
    }
    p.memory(sub(r, 0.2, 31.8, r.w - 0.4, 5), 5, 2);
  },
  // A systolic array beside the softmax, layer norm and GELU units.
  bert(p, r) {
    const n = 14, s = 15.7 / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = r.x + i * s, y = r.y + 0.15 + j * s, phase = (i + j) / (2 * n - 2);
      p.box(x + 0.08, y + 0.08, s * 0.58, s * 0.8, 0.5, MEMORY, phase);
      p.box(x + s * 0.72, y + 0.08, s * 0.2, s * 0.8, 0.3, METAL, phase);
    }
    p.memory(sub(r, 16.3, 0.2, 5.4, 4.8), 2, 2, MACRO); p.logic(sub(r, 22, 0.2, 5.8, 4.8));
    p.logic(sub(r, 16.3, 5.4, 6.6, 4.9)); p.memory(sub(r, 23.2, 5.4, 4.6, 4.9), 1, 3);
    p.memory(sub(r, 16.3, 10.7, 3.4, 5), 1, 2, MACRO); p.logic(sub(r, 20, 10.7, 7.8, 5));
  },
  // Sixty milliseconds of the same scheduler that runs on the kernel's page.
  kernel(p, r) {
    const tasks = [{ period: 10, run: 3 }, { period: 15, run: 5 }, { period: 30, run: 8 }], n = 60, s = (r.w - 0.6) / n;
    schedule(tasks, n).slots.forEach((task, t) => {
      for (let k = 0; k < 3; k++) p.box(r.x + 0.3 + t * s, r.y + 0.35 + k * 1.75, s * 0.74, 1.4, task === k ? 0.75 : 0.16, task === k ? [GOLD, MACRO, MEMORY][k] : DARK, task === k ? t / n : -1);
    });
    p.memory(sub(r, 0.3, 6.1, 7.4, 9.6), 4, 4, MEMORY);
    p.logic(sub(r, 8.1, 6.1, 9.6, 6.2)); p.memory(sub(r, 8.1, 12.7, 9.6, 3), 6, 1, MACRO);
  },
  // Identities on one side, questions on the other, and a wall between them.
  clearcourse(p, r) {
    p.memory(sub(r, 0.3, 0.3, 4.6, 7.4), 2, 4, MACRO); p.logic(sub(r, 0.3, 8, 4.6, 4.7));
    p.box(r.x + 5.4, r.y + 0.3, 0.35, r.h - 0.6, 0.9, GOLD, 0.5); p.box(r.x + 6.1, r.y + 0.3, 0.35, r.h - 0.6, 0.9, GOLD, 0.5);
    p.logic(sub(r, 6.9, 0.3, 7.8, 5.6)); p.memory(sub(r, 6.9, 6.2, 7.8, 6.5), 3, 3, MEMORY);
  },
  // A target.
  'sw1ft-shot'(p, r) {
    const cx = r.x + 6.5, cy = r.y + r.h / 2, s = 0.5;
    for (let x = 0; x < 26; x++) for (let y = 0; y < 26; y++) {
      const X = r.x + x * s, Y = r.y + y * s, d = Math.hypot(X + s / 2 - cx, Y + s / 2 - cy), ring = Math.floor(d / 1.22);
      if (ring < 5) p.box(X + 0.04, Y + 0.04, s * 0.84, s * 0.84, ring % 2 ? 0.2 : 0.55 - ring * 0.05, ring === 0 ? GOLD : ring % 2 ? DARK : MACRO, ring % 2 ? -1 : 1 - ring / 5);
      else p.box(X + 0.04, Y + 0.04, s * 0.84, s * 0.4, 0.14, LOGIC, -1, (p.rnd() - 0.5));
    }
    p.memory(sub(r, 13.3, 0.3, 2.5, r.h - 0.6), 1, 5);
  },
  // Seven smaller projects, seven small macros.
  more(p, r) {
    p.memory(sub(r, 0.3, 0.3, 4, 5.6), 2, 3); p.logic(sub(r, 4.7, 0.3, 4.6, 3.2)); p.memory(sub(r, 9.7, 0.3, 4, 3.2), 4, 1, MACRO);
    p.memory(sub(r, 4.7, 3.9, 5.6, 4.2), 7, 5, MEMORY, (i, j) => (i + j) / 12); p.logic(sub(r, 10.7, 3.9, 3, 4.2));
    p.logic(sub(r, 0.3, 6.3, 4, 6.4)); p.wires(sub(r, 4.7, 8.5, 9, 4.2), 9, true, 0.4, (i) => i / 9);
  },
  // Two copies of the same evidence. The gold cells are the ones the second copy had lost.
  'magnet-forensics'(p, r) {
    const nx = 13, ny = 19, sx = 13.6 / nx, sy = (r.h - 0.4) / ny;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const v = p.rnd(), lost = p.rnd() < 0.07, kind = v < 0.55 ? MEMORY : MACRO, z = 0.25 + v * 0.2, w = sx * (0.6 + p.rnd() * 0.26), y = r.y + 0.2 + j * sy, phase = j / ny;
      p.box(r.x + 0.2 + i * sx, y, w, sy * 0.72, z, kind, phase, (v - 0.5) * 0.5);
      p.box(r.x + 17.2 + i * sx, y, w, sy * 0.72, lost ? 0.6 : z, lost ? GOLD : kind, phase, (v - 0.5) * 0.5);
    }
    p.wires(sub(r, 14.1, 0.2, 2.8, r.h - 0.4), 34, true, 0.4, (i) => i / 34);
  },
  // Live data moving through a pipeline, with a register column after each stage.
  geotab(p, r) {
    const stages = [7.2, 4.6, 6.4, 4.2, 5.8]; let x = 0.3;
    stages.forEach((w, i) => {
      const along = (X: number) => (X - r.x) / r.w;
      if (i === 2) p.memory(sub(r, x, 0.3, w, r.h - 0.6), 4, 5, MACRO, (a) => along(r.x + x + (a / 4) * w));
      else p.logic(sub(r, x, 0.3, w, r.h - 0.6), { phase: along });
      x += w;
      for (let j = 0; j < 26; j++) p.box(r.x + x, r.y + 0.3 + (j * (r.h - 0.6)) / 26, 0.34, 0.4, 0.6, i % 2 ? MEMORY : GOLD, along(r.x + x));
      x += 0.55;
    });
  },
  // A wind turbine drawn in the top metal, the way chip designers sign their work.
  'liftwerx-vr'(p, r) {
    const cx = r.x + 7.4, cy = r.y + 5.6, s = 0.34, nx = 42, ny = 40;
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
      const X = r.x + 0.2 + i * s, Y = r.y + 0.2 + j * s, dx = X + s / 2 - cx, dy = Y + s / 2 - cy, d = Math.hypot(dx, dy);
      let on = d < 0.62 || (dy > 0 && Math.abs(dx) < 0.22 + dy * 0.035);
      for (let b = 0; b < 3; b++) {
        const a = -Math.PI / 2 + 0.35 + (b * 2 * Math.PI) / 3, u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a);
        if (u > 0.3 && u < 5.3 && v > -0.16 && v < 0.62 * (1 - u / 5.8)) on = true;
      }
      p.box(X, Y, s * 0.86, s * 0.86, on ? 0.6 : 0.12, on ? GOLD : LOGIC, on ? Math.min(d / 9, 1) : -1, on ? 0 : (p.rnd() - 0.5) * 0.7);
    }
    p.memory(sub(r, 15, 0.3, 7.4, 6.6), 3, 3); p.logic(sub(r, 22.8, 0.3, 7.9, 6.6)); p.logic(sub(r, 15, 7.3, 9.2, 6.4)); p.memory(sub(r, 24.6, 7.3, 6.1, 6.4), 2, 4, MACRO);
  },
  // One message in, everyone gets it.
  cooperators(p, r) {
    const w = 3.3, x0 = r.x + 0.4, mid = r.y + r.h / 2, t = 0.24;
    p.box(x0, mid - 0.9, 2, 1.8, 0.7, GOLD, 0);
    let ends = [mid];
    for (let k = 0; k < 5; k++) {
      const x = x0 + 2 + k * w, gap = (r.h - 0.9) / 2 ** (k + 1) / 2, next: number[] = [];
      for (const y of ends) {
        p.box(x, y - t / 2, w * 0.5, t, 0.5, GOLD, (k + 0.2) / 6);
        p.box(x + w * 0.5, y - gap, t, gap * 2, 0.5, GOLD, (k + 0.5) / 6);
        for (const Y of [y - gap, y + gap]) { p.box(x + w * 0.5, Y - t / 2, w * 0.5, t, 0.5, GOLD, (k + 0.8) / 6); next.push(Y); }
      }
      ends = next;
    }
    for (const y of ends) for (let i = 0; i < 9; i++) p.box(x0 + 18.8 + i * 1.32, y - 0.1, 1.1, 0.2, 0.34, i % 3 ? MACRO : MEMORY, 0.86 + i * 0.015);
  },
  // Parcels on a conveyor that doubles back on itself.
  dematic(p, r) {
    const rows = 4, s = (r.h - 0.5) / rows, w = r.w - 0.8;
    for (let k = 0; k < rows; k++) {
      const y = r.y + 0.3 + k * s;
      p.box(r.x + 0.4, y, w, 0.16, 0.42, METAL); p.box(r.x + 0.4, y + s * 0.72, w, 0.16, 0.42, METAL);
      if (k < rows - 1) p.box(k % 2 ? r.x + 0.4 : r.x + 0.4 + w - 0.3, y + s * 0.72, 0.3, s * 0.36, 0.42, METAL);
      for (let i = 0; i < 26; i++) {
        const X = r.x + 0.8 + (i * (w - 0.6)) / 26, f = (k + (k % 2 ? 1 - i / 26 : i / 26)) / rows;
        p.box(X, y + 0.26, 0.4 + p.rnd() * 0.55, s * 0.72 - 0.38, 0.3 + p.rnd() * 0.3, p.rnd() < 0.25 ? GOLD : p.rnd() < 0.5 ? MACRO : MEMORY, f);
      }
    }
  },
  // Eight courses, eight banks.
  waterloo(p, r) {
    for (let i = 0; i < 8; i++) {
      const x = 0.3 + (i % 4) * 7.9, y = i < 4 ? 0.3 : 11.9;
      p.memory(sub(r, x, y, 7.6, 7.8), 3, 5, i % 3 === 1 ? MACRO : MEMORY, (_, b) => (i + b / 5) / 8);
    }
    p.logic(sub(r, 0.3, 8.5, r.w - 0.6, 3));
  },
  // Five awards, five coils.
  awards(p, r) {
    p.coil(r.x + 0.5, r.y + 0.5, 7.6, 4, 0.42, 0, 0.2); p.coil(r.x + 8.9, r.y + 0.5, 7.6, 4, 0.42, 0.2, 0.4);
    p.coil(r.x + 0.5, r.y + 12, 7.6, 4, 0.42, 0.4, 0.6); p.coil(r.x + 8.9, r.y + 12, 7.6, 4, 0.42, 0.6, 0.8);
    p.coil(r.x + 6.8, r.y + 8.4, 3.4, 2, 0.32, 0.8, 1);
    p.logic(sub(r, 0.4, 8.5, 6, 3.1)); p.logic(sub(r, 10.6, 8.5, 6, 3.1));
  },
  // Court lines, to scale.
  tennis(p, r) {
    const s = 0.72, w = 10.97 * s, l = 23.77 * s, x = r.x + 0.9, y = r.y + (r.h - l) / 2, t = 0.2, z = 0.5;
    const across = (X: number, Y: number, W: number, f: number) => p.box(x + X * s, y + Y * s - t / 2, W * s, t, z, GOLD, f), down = (X: number, Y: number, H: number, f: number) => p.box(x + X * s - t / 2, y + Y * s, t, H * s, z, GOLD, f);
    p.logic({ x: r.x + 0.3, y: r.y + 0.3, w: 9.1, h: r.h - 0.6 }, { row: 0.6, density: 1 });
    across(0, 0, 10.97, 0); across(0, 23.77, 10.97, 1); across(1.37, 5.485, 8.23, 0.25); across(1.37, 18.285, 8.23, 0.75); p.box(x - 0.3, y + l / 2 - 0.15, w + 0.6, 0.3, 0.9, METAL, 0.5);
    for (const X of [0, 1.37, 9.6, 10.97]) down(X, 0, 23.77, 0.5);
    down(5.485, 5.485, 12.8, 0.5);
    p.memory(sub(r, 9.9, 0.3, 6.8, 11.4), 2, 5); p.memory(sub(r, 9.9, 12, 6.8, 7.7), 3, 3, MACRO);
  },
  // Power transistors and the coil of a charge controller.
  waturbine(p, r) {
    for (let k = 0; k < 2; k++) {
      p.wires(sub(r, 0.5 + k * 5.6, 0.5, 5, 12), 11, false, 0.5, (i) => (k + i / 11) / 3);
      p.box(r.x + 0.5 + k * 5.6, r.y + 0.3, 5, 0.6, 0.7, GOLD, k / 3); p.box(r.x + 0.5 + k * 5.6, r.y + 12.1, 5, 0.6, 0.7, GOLD, (k + 1) / 3);
    }
    p.coil(r.x + 12, r.y + 0.5, 8.4, 5, 0.42, 0.66, 1);
    p.memory(sub(r, 12, 9.4, 8.6, 3.4), 6, 1, MACRO); p.logic(sub(r, 0.4, 13.2, 13, 6.4)); p.memory(sub(r, 13.8, 13.2, 6.8, 6.4), 3, 2);
  },
  // Skills run through all of it, so they get the interconnect.
  skills(p, r) {
    p.wires(sub(r, 0.4, 0.2, r.w - 0.8, r.h - 0.4), 15, false, 0.5, (i) => (i * 7 % 15) / 15);
    for (let k = 0; k < 17; k++) {
      const y = 1.2 + k * 4;
      for (let i = 0; i < 15; i++) if (p.rnd() < 0.5) p.box(r.x + 0.28 + i * 0.613, r.y + y + (i % 3) * 0.75, 0.52, 0.5, 0.72, i % 4 ? MEMORY : GOLD, p.rnd());
      p.box(r.x + 0.2, r.y + y + 2.6, r.w - 0.4, 0.24, 0.62, METAL, k / 17);
    }
  },
};

export function drawCells() {
  const p = new Pen();
  // Bond pads around the edge.
  for (const c of pads) for (const [x, y] of [[c, 2.05], [c, 97.95], [2.05, c], [97.95, c]]) p.box(x - 0.95, y - 0.95, 1.9, 1.9, 0.3, GOLD, -1, p.rnd() - 0.5);
  for (const [x, y, w, h] of [[0.3, 0.3, 99.4, 0.25], [0.3, 99.45, 99.4, 0.25], [0.3, 0.3, 0.25, 99.4], [99.45, 0.3, 0.25, 99.4], [3.6, 3.6, 92.8, 0.3], [3.6, 96.1, 92.8, 0.3], [3.6, 3.6, 0.3, 92.8], [96.1, 3.6, 0.3, 92.8]]) p.box(x, y, w, h, 0.4, METAL);
  blocks.forEach((b, i) => {
    p.block = i;
    p.rnd = random(i * 7919 + 11);
    if (!layouts[b.id]) throw new Error(`"${b.id}" has no layout in src/chip/cells.ts`);
    layouts[b.id](p, b);
    // Guard ring.
    for (const [x, y, w, h] of [[b.x - 0.4, b.y - 0.4, b.w + 0.8, 0.16], [b.x - 0.4, b.y + b.h + 0.24, b.w + 0.8, 0.16], [b.x - 0.4, b.y - 0.4, 0.16, b.h + 0.8], [b.x + b.w + 0.24, b.y - 0.4, 0.16, b.h + 0.8]]) p.box(x, y, w, h, 0.36, METAL);
  });
  return { shape: new Float32Array(p.shape), info: new Float32Array(p.info), tint: new Float32Array(p.tint), count: p.tint.length };
}
