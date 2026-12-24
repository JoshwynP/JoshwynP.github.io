// Shared data for the chip floorplan and the sparrow, exported from the Chrysalis project.
// Each placed cell is four characters: x, y, slot in the tile (8 = a full block), and owner.
import data from '../data/tiles.json';

const digits = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ-_';
export const read = (c: string) => digits.indexOf(c);

export interface Cell { x: number; y: number; slot: number; owner: number }
export const cells: Cell[] = (data.chip.match(/.{4}/g) ?? []).map((s) => ({
  x: read(s[0]), y: read(s[1]), slot: read(s[2]), owner: Number(s[3]),
}));
export const owners = ['audio', 'network', 'memory', 'host', 'generated'] as const;
export const ownerColours = ['38,190,140', '74,132,240', '245,176,50', '170,110,220', '150,160,175'];
export const slowestPath = data.path as [number, number][];
export const bird = data;

// Position of a cell inside a unit square.
export const place = (x: number, y: number) => ({ x: 0.14 + ((x + 0.5) * 0.72) / 26, y: 0.95 - ((y + 0.5) * 0.9) / 32 });
export function cellRect(c: Cell) {
  if (c.slot === 8) return { ...place(c.x, c.y), w: 0.02, h: 0.02 };
  return { x: place(c.x, 0).x, y: 0.95 - ((c.y + (c.slot + 0.5) / 8) * 0.9) / 32, w: 0.0235, h: 0.0027 };
}
export function drawPackage(g: CanvasRenderingContext2D, X: number, Y: number, S: number) {
  g.fillStyle = '#1d2429';
  g.beginPath();
  g.roundRect(X + S * 0.09, Y, S * 0.82, S, S * 0.02);
  g.fill();
  g.fillStyle = '#8d99a3';
  for (let i = 0; i < 12; i++) {
    const q = 0.09 + i * 0.0745;
    g.fillRect(X + S * 0.055, Y + S * (q - 0.012), S * 0.035, S * 0.024);
    g.fillRect(X + S * 0.91, Y + S * (q - 0.012), S * 0.035, S * 0.024);
  }
}
export function drawSlowestPath(g: CanvasRenderingContext2D, X: number, Y: number, S: number, amount = 1) {
  const n = Math.max(1, Math.ceil(amount * (slowestPath.length - 1)));
  g.strokeStyle = '#ff5a4d';
  g.lineWidth = Math.max(2, S * 0.005);
  g.lineJoin = 'round';
  g.beginPath();
  slowestPath.slice(0, n + 1).forEach(([x, y], i) => {
    const p = place(x, y);
    g[i ? 'lineTo' : 'moveTo'](X + S * p.x, Y + S * p.y);
  });
  g.stroke();
}
