// Turns words into outlines while the site builds, so the scenes can paint them on the ground
// without the browser having to load a font parser.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import opentype from 'opentype.js';

const file = createRequire(import.meta.url).resolve(
  '@fontsource/special-gothic-expanded-one/files/special-gothic-expanded-one-latin-400-normal.woff',
);
const bytes = readFileSync(file);
const font = opentype.parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));

export interface Lettering { width: number; d: string }

/** One line of text, 100 units to the em, with the baseline at zero. */
export function lettering(text: string): Lettering {
  return { width: Math.round(font.getAdvanceWidth(text, 100)), d: font.getPath(text, 0, 0, 100).toPathData(1) };
}
