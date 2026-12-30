// Gathers what each 3D scene needs: its court colour, pictures and the words on its objects.
import { getImage } from 'astro:assets';
import { getEntry, type CollectionEntry } from 'astro:content';
import { jobs, type Job } from '../data/experience';
import { words } from '../data/props';
import type { Stop } from '../data/story';
import type { StopData } from '../scene/world';
import { lettering } from './lettering';
import board from '../assets/textures/board.jpg';
import headshot from '../assets/photos/headshot.jpg';
import standing from '../assets/cutouts/turbine-standing.webp';

const url = async (src: ImageMetadata, width?: number) => (await getImage({ src, width: width && Math.min(width, src.width), format: 'webp' })).src;

async function pictures(id: string): Promise<Record<string, string>> {
  if (id === 'hero') return { me: await url(headshot) };
  if (id === 'liftwerx-vr') return { me: await url(standing, 360) };
  if (id === 'chrysalis') return { board: await url(board) };
  if (id === 'fork') return { ...(await pictures('liftwerx-vr')), ...(await pictures('chrysalis')) };
  const cover = (await getEntry('projects', id))?.data.cover;
  return cover ? { cover: await url(cover, 1600) } : {};
}
/** `names` are the other stops' names and years, for the opening court's tiles. */
export async function sceneFor({ id, short, year = '', surface, painted = [] }: Stop, names: string[] = []): Promise<StopData> {
  const said = [...(words[id] ?? []), ...names];
  return {
    id, name: short, year, surface, title: painted.map(lettering), assets: await pictures(id),
    ...(said.length && { letters: Object.fromEntries(said.map((w) => [w, lettering(w)])) }),
  };
}

export const jobStop = (j: Job): Stop => ({
  id: j.id, surface: j.surface, short: j.short, year: j.year, title: j.company, role: j.title, when: j.dates, text: j.story,
  links: j.page ? [{ label: 'See what I built', href: `/jobs/${j.id}/` }] : [],
});
export const projectStop = ({ id, data: d }: CollectionEntry<'projects'>): Stop => ({
  id, surface: d.surface, short: d.short ?? d.title, year: d.year, title: d.title, role: d.role, when: d.when, text: d.story ?? d.summary,
  links: [{ label: 'See the project', href: `/projects/${id}/` }],
});
/** The court for a page about one project or job. */
export function pageStop(p: CollectionEntry<'projects'>): Stop {
  const job = p.data.job && jobs.find((j) => j.id === p.id);
  return job ? jobStop(job) : projectStop(p);
}
