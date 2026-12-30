import type { ImageMetadata } from 'astro';

/** Photographs of the mountain, one per stop, taken by scripts/stills.mjs. */
const files = import.meta.glob<{ default: ImageMetadata }>('../assets/stills/*.jpg', { eager: true });
export const still = (id: string) => files[`../assets/stills/${id}.jpg`]?.default;
