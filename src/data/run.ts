// The stops on the mountain, from the summit down. Jobs, projects and school stay in separate parts of the run.
import type { ImageMetadata } from 'astro';
import { jobs } from './experience';
import { jobPages, projectsInOrder } from './projects';
import profile from './profile.json';
import { stops as places } from '../mountain/stops';
import turbine from '../assets/photos/turbine-seated.jpg';

export interface Stop {
  id: string;
  zone: 'work' | 'projects' | 'school';
  /** Name on the run profile. */
  short: string;
  title: string;
  /** Beside the title: what it was and when. */
  role: string;
  when: string;
  text: string;
  picture?: { src: ImageMetadata; alt: string };
  link?: { label: string; href: string };
}

export async function runStops(): Promise<Stop[]> {
  const pages = new Set((await jobPages()).map((p) => p.id));
  const work = jobs.map((j): Stop => ({
    id: j.id, zone: 'work', short: j.short, title: j.company, role: j.title.replace(/, two terms$/, ''), when: j.dates, text: j.story,
    picture: j.id === 'liftwerx-vr' ? { src: turbine, alt: 'Joshwyn in a helmet and harness on top of a wind turbine in Texas' } : undefined,
    link: pages.has(j.id) ? { label: 'See what I built', href: `/work/${j.id}/` } : { label: 'Read more', href: `/work/#${j.id}` },
  }));
  const projects = (await projectsInOrder()).reverse().map(({ id, data: p }): Stop => ({
    id, zone: 'projects', short: p.short ?? p.title, title: p.title, role: p.role.split(', with')[0], when: p.when, text: p.story ?? p.summary,
    picture: p.cover && { src: p.cover, alt: p.coverAlt }, link: { label: 'See the project', href: `/projects/${id}/` },
  }));
  const school: Stop[] = [
    {
      id: 'awards', zone: 'school', short: 'Awards', title: 'Academic All-Canadian', role: 'U SPORTS, 2025–26', when: 'Awards',
      text: "I got this for my grades while playing varsity tennis, with a commendation from the Governor General. I've also had Excellent Standing for five terms in a row.",
      link: { label: 'All awards', href: '/school/#awards' },
    },
    {
      id: 'teams', zone: 'school', short: 'Teams', title: 'Varsity tennis and WATurbine', role: 'Player, coach and power team lead', when: '2024 to now',
      text: "I play for the Waterloo men's team in the OUA and U SPORTS, and coach tennis and skiing at Level 1. I also led the team that designed the power electronics for a student-built wind turbine.",
      link: { label: 'Read more', href: '/school/#teams' },
    },
    {
      id: 'waterloo', zone: 'school', short: 'Waterloo', title: 'University of Waterloo', role: 'BASc in Computer Engineering, Honours, Co-op', when: 'September 2022 to April 2027',
      text: "Where the climb started. I came in with a President's Scholarship of Distinction, and most of my hardware projects began in a class here.",
      link: { label: 'Courses', href: '/school/' },
    },
  ];
  const all = [...work, ...projects, ...school];
  for (const { id } of all) if (!places[id]) throw new Error(`"${id}" needs a place on the mountain in src/mountain/stops.ts`);
  return all;
}

const high = profile.heights[0], low = profile.heights.at(-1)!;
export const zones = [['work', 'Work'], ['projects', 'Projects'], ['school', 'School']] as const;
export const along = (id: string) => places[id].s / profile.length;
export const heightAt = (f: number) => profile.heights[Math.round(Math.min(Math.max(f, 0), 1) * (profile.heights.length - 1))];
/** The side view of the run as an SVG path, 1000 wide and 100 tall. */
export const profilePath = profile.heights.map((h, i, a) => `${i ? 'L' : 'M'}${((i / (a.length - 1)) * 1000).toFixed(1)} ${(4 + ((high - h) / (high - low)) * 90).toFixed(1)}`).join('');
export const profileY = (f: number) => (4 + ((high - heightAt(f)) / (high - low)) * 90) / 100;
