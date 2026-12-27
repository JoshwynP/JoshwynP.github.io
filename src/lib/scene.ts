// Gathers what each 3D scene needs: its painted name, court colour, pictures and the words on its objects.
import { getImage } from 'astro:assets';
import { getEntry, type CollectionEntry } from 'astro:content';
import { jobs, type Job } from '../data/experience';
import { words } from '../data/props';
import type { Stop } from '../data/story';
import type { SurfaceId } from '../data/surfaces';
import type { StopData } from '../scene/world';
import { lettering } from './lettering';
import board from '../assets/textures/board.jpg';
import crossed from '../assets/cutouts/turbine-crossed.webp';
import standing from '../assets/cutouts/turbine-standing.webp';

const url = async (src: ImageMetadata, width?: number) => (await getImage({ src, width: width && Math.min(width, src.width), format: 'webp' })).src;

async function pictures(id: string): Promise<Record<string, string>> {
  if (id === 'hero') return { me: await url(crossed) };
  if (id === 'liftwerx-vr') return { me: await url(standing, 360) };
  if (id === 'chrysalis') return { board: await url(board) };
  if (id === 'fork') return { ...(await pictures('liftwerx-vr')), ...(await pictures('chrysalis')) };
  const cover = (await getEntry('projects', id))?.data.cover;
  return cover ? { cover: await url(cover, 1600) } : {};
}
export async function sceneFor({ id, surface, painted }: { id: string; surface: SurfaceId; painted: string[] }): Promise<StopData> {
  const said = words[id];
  return {
    id, surface, title: painted.map(lettering), assets: await pictures(id),
    ...(said && { letters: Object.fromEntries(said.map((w) => [w, lettering(w)])) }),
  };
}

export const jobStop = (j: Job): Stop => ({
  id: j.id, surface: j.surface, painted: j.painted, short: j.short, year: j.year, title: j.company, when: j.dates, text: j.story, hint: j.hint,
  links: j.page ? [{ label: `More about ${j.company}`, href: `/jobs/${j.id}/` }] : [],
});
export const projectStop = ({ id, data: d }: CollectionEntry<'projects'>): Stop => ({
  id, surface: d.surface, painted: d.painted.length ? d.painted : [d.title], short: d.short ?? d.title, year: d.year, title: d.title, when: d.when, text: d.story ?? d.summary, hint: d.hint,
  links: [{ label: `More about ${d.short ?? d.title}`, href: `/projects/${id}/` }],
});
/** The court for a page about one project or job. */
export function pageStop(p: CollectionEntry<'projects'>): Stop {
  const job = p.data.job && jobs.find((j) => j.id === p.id);
  return job ? jobStop(job) : projectStop(p);
}
