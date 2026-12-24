// Gathers what a 3D scene needs from a project: its painted name, court colour and pictures.
import { getImage } from 'astro:assets';
import type { CollectionEntry } from 'astro:content';
import type { StopData } from '../scene/world';
import { lettering } from './lettering';
import board from '../assets/textures/board.jpg';
import crossed from '../assets/cutouts/turbine-crossed.webp';
import standing from '../assets/cutouts/turbine-standing.webp';

const url = async (src: ImageMetadata, width?: number) => (await getImage({ src, width: width && Math.min(width, src.width), format: 'webp' })).src;

export async function heroStop(): Promise<StopData> {
  return { id: 'hero', surface: 'clay', title: ['Joshwyn', 'Parekh'].map(lettering), assets: { me: await url(crossed) } };
}
export async function projectStop({ id, data }: CollectionEntry<'projects'>): Promise<StopData> {
  const assets: Record<string, string> = {};
  if (id === 'chrysalis') assets.board = await url(board);
  else if (id === 'liftwerx-vr') assets.me = await url(standing, 360);
  else if (data.cover) assets.cover = await url(data.cover, 1600);
  return { id, surface: data.surface, title: data.painted.map(lettering), assets };
}
