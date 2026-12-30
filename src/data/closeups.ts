// Pictures taken from the board on the home page by scripts/closeups.mjs: wide ones of the block on the
// chip for each project page, and small ones of each model.
type File = { default: ImageMetadata };
const files = import.meta.glob<File>('../assets/closeups/*.jpg', { eager: true }), stills = import.meta.glob<File>('../assets/stills/*.jpg', { eager: true });
export const closeUp = (id: string) => files[`../assets/closeups/${id}.jpg`]?.default;
export const still = (id: string) => stills[`../assets/stills/${id}.jpg`]?.default;
