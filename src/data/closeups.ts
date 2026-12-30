// Pictures of each block, taken from the chip on the home page by scripts/closeups.mjs.
const files = import.meta.glob<{ default: ImageMetadata }>('../assets/closeups/*.jpg', { eager: true });
export const closeUp = (id: string) => files[`../assets/closeups/${id}.jpg`]?.default;
