// A small autorouter. It finds a way across the board for every trace, turning only in 45 degree steps,
// keeping off the labels and off the traces that are already there.
import type { Point } from './letters';

export interface Box { x: number; y: number; w: number; h: number }
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];

export class Router {
  cols: number; rows: number; cost: Float32Array; used: Uint8Array;
  constructor(public width: number, public height: number, public step: number) {
    this.cols = Math.ceil(width / step) + 1; this.rows = Math.ceil(height / step) + 1;
    this.cost = new Float32Array(this.cols * this.rows); this.used = new Uint8Array(this.cols * this.rows);
  }
  cell = (x: number, y: number) => Math.min(this.rows - 1, Math.max(0, Math.round(y / this.step))) * this.cols + Math.min(this.cols - 1, Math.max(0, Math.round(x / this.step)));
  at = (c: number): Point => [(c % this.cols) * this.step, Math.floor(c / this.cols) * this.step];
  /** Makes an area expensive to cross. */
  block({ x, y, w, h }: Box, cost: number, margin = 0) {
    const s = this.step;
    for (let j = Math.max(0, Math.ceil((y - margin) / s)); j <= Math.min(this.rows - 1, Math.floor((y + h + margin) / s)); j++)
      for (let i = Math.max(0, Math.ceil((x - margin) / s)); i <= Math.min(this.cols - 1, Math.floor((x + w + margin) / s)); i++) this.cost[j * this.cols + i] = Math.max(this.cost[j * this.cols + i], cost);
  }
  free = (c: number) => this.cost[c] === 0 && this.used[c] === 0;
  private mark(cells: number[]) { for (const c of cells) this.used[c] = 1; }

  route(from: Point, heading: number, goals: Point[]): Point[] | null {
    const { cols, rows } = this, n = cols * rows, best = new Float32Array(n * 8).fill(Infinity), back = new Int32Array(n * 8).fill(-1);
    const ends = new Set(goals.map(([x, y]) => this.cell(x, y))), start = this.cell(...from) * 8 + heading;
    const near = (c: number) => { let m = Infinity; const x = c % cols, y = (c / cols) | 0; for (const e of ends) { const a = Math.abs((e % cols) - x), b = Math.abs(((e / cols) | 0) - y); m = Math.min(m, Math.max(a, b) + 0.414 * Math.min(a, b)); } return m; };
    // A heap of [cost so far plus distance left, state].
    const heap: [number, number][] = [[0, start]];
    best[start] = 0;
    const push = (v: [number, number]) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
    const pop = () => { const top = heap[0], v = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= v[0]) break; heap[i] = heap[k]; i = k; } heap[i] = v; } return top; };
    while (heap.length) {
      const [f, s] = pop(), c = (s / 8) | 0, d = s % 8, g = best[s];
      if (f - near(c) > g + 0.01) continue;
      if (ends.has(c)) {
        const cells: number[] = [];
        for (let q = s; q >= 0; q = back[q]) cells.push((q / 8) | 0);
        this.mark(cells);
        return this.tidy(cells.reverse().map(this.at));
      }
      const x = c % cols, y = (c / cols) | 0;
      for (const turn of [0, 1, -1]) {
        const e = (d + turn + 8) % 8, i = x + DX[e], j = y + DY[e];
        if (i < 0 || j < 0 || i >= cols || j >= rows) continue;
        const to = j * cols + i, t = to * 8 + e;
        // Slipping diagonally between two cells of another trace counts as crossing it.
        const cross = this.used[to] || (e % 2 && this.used[y * cols + i] && this.used[j * cols + x]) ? 14 : 0;
        const cost = g + (e % 2 ? 1.414 : 1) + (turn ? 0.7 : 0) + this.cost[to] + cross;
        if (cost < best[t]) { best[t] = cost; back[t] = s; push([cost + near(to), t]); }
      }
    }
    return null;
  }
  /** A spare trace: runs out over free board, turns now and then, and stops when it's boxed in. */
  wander(from: Point, heading: number, length: number, random: () => number): Point[] {
    const { cols, rows } = this, cells = [this.cell(...from)];
    let d = heading;
    while (cells.length < length) {
      const c = cells[cells.length - 1], ok = (e: number) => { const i = (c % cols) + DX[e], j = ((c / cols) | 0) + DY[e]; if (i < 1 || j < 1 || i >= cols - 1 || j >= rows - 1) return -1; const t = j * cols + i; return this.free(t) && !(e % 2 && (this.used[((c / cols) | 0) * cols + i] || this.used[j * cols + (c % cols)])) ? t : -1; };
      const tries = random() < 0.14 ? [d + (random() < 0.5 ? 1 : 7), d, d + 7, d + 1] : [d, d + 1, d + 7];
      const e = tries.map((q) => q % 8).find((q) => Math.abs(((q - heading + 12) % 8) - 4) <= 2 && ok(q) >= 0);
      if (e === undefined) break;
      cells.push(ok(e)); d = e;
    }
    this.mark(cells);
    return this.tidy(cells.map(this.at));
  }
  private tidy = (p: Point[]) => p.filter((q, i) => !i || i === p.length - 1 || Math.abs((q[0] - p[i - 1][0]) - (p[i + 1][0] - q[0])) > 0.01 || Math.abs((q[1] - p[i - 1][1]) - (p[i + 1][1] - q[1])) > 0.01);
}
