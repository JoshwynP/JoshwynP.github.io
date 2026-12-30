// Where everything sits on the die, in units of 1/100 of its width. y runs down, like the page.
export interface Rect { x: number; y: number; w: number; h: number }
export type Side = 'left' | 'right' | 'bottom' | 'top';
export interface Block extends Rect {
  id: string;
  side: Side;
  /** Bond pad it leaves the die from, as a distance along its side. */
  pad: number;
  /** Extra corners on the way to the pad, for blocks that don't touch the edge. */
  via?: [number, number][];
}

/** Listed in the order their pads run along each side. */
export const blocks: Block[] = [
  { id: 'magnet-forensics', side: 'left', x: 5, y: 5, w: 31, h: 20, pad: 15 },
  { id: 'geotab', side: 'left', x: 5, y: 26, w: 31, h: 15, pad: 33 },
  { id: 'liftwerx-vr', side: 'left', x: 5, y: 42, w: 31, h: 14, pad: 49 },
  { id: 'cooperators', side: 'left', x: 5, y: 57, w: 31, h: 8.5, pad: 61 },
  { id: 'dematic', side: 'left', x: 5, y: 66.5, w: 31, h: 6.5, pad: 70 },

  { id: 'chrysalis', side: 'right', x: 65, y: 5, w: 30, h: 37, pad: 16 },
  { id: 'tellme', side: 'right', x: 48, y: 5, w: 16, h: 37, pad: 38, via: [[60, 42], [60.5, 42.5], [94, 42.5]] },
  { id: 'bert', side: 'right', x: 67, y: 43, w: 28, h: 16, pad: 50 },
  { id: 'kernel', side: 'right', x: 48, y: 43, w: 18, h: 16, pad: 59.5, via: [[62, 59], [62.5, 59.5]] },
  { id: 'clearcourse', side: 'right', x: 80, y: 60, w: 15, h: 13, pad: 66 },
  { id: 'sw1ft-shot', side: 'right', x: 63, y: 60, w: 16, h: 13, pad: 72.5, via: [[74, 73], [74.6, 73.6], [94.6, 73.6]] },
  { id: 'more', side: 'right', x: 48, y: 60, w: 14, h: 13, pad: 78, via: [[57, 73], [58.4, 74.4], [94.6, 74.4]] },

  { id: 'waterloo', side: 'bottom', x: 5, y: 75, w: 32, h: 20, pad: 21 },
  { id: 'awards', side: 'bottom', x: 38, y: 75, w: 17, h: 20, pad: 46 },
  { id: 'tennis', side: 'bottom', x: 56, y: 75, w: 17, h: 20, pad: 64 },
  { id: 'waturbine', side: 'bottom', x: 74, y: 75, w: 21, h: 20, pad: 84 },

  { id: 'skills', side: 'top', x: 37, y: 5, w: 10, h: 68, pad: 42 },
];
/** Bond pads run along every side of the die. */
export const pads = Array.from({ length: 26 }, (_, i) => 5.87 + i * 3.53);
for (const b of blocks) b.pad = pads.reduce((a, p) => (Math.abs(p - b.pad) < Math.abs(a - b.pad) ? p : a));

export const blockAt = (x: number, y: number) =>
  blocks.findIndex((b) => x >= b.x - 0.5 && x <= b.x + b.w + 0.5 && y >= b.y - 0.5 && y <= b.y + b.h + 0.5);

/** How wide the die is compared with its package. */
export const DIE = 0.72;
