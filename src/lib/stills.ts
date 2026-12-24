// Pictures of the 3D scenes, made by scripts/stills.mjs. A project without one uses its cover.
import type { CollectionEntry } from 'astro:content';
const files = import.meta.glob<{ default: ImageMetadata }>('../assets/stills/*.jpg', { eager: true });
export const still = (id: string) => files[`../assets/stills/${id}.jpg`]?.default;
export const pictureOf = (p: CollectionEntry<'projects'>) => still(p.id) ?? p.data.cover;
