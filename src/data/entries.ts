// Everything on the chip: one entry per block, with its label and the text in its panel.
// Work comes from experience.ts and projects from src/content/projects. School is written here.
import type { ImageMetadata } from 'astro';
import type { CollectionEntry } from 'astro:content';
import { blocks, type Side } from '../chip/floorplan';
import turbine from '../assets/photos/turbine-seated.jpg';
import { awards, education, jobs, leadership, more } from './experience';
import { jobPages, projectsInOrder } from './projects';

export const areas = ['Hardware', 'Systems', 'Software', 'Cloud', '3D'] as const;
export type Area = (typeof areas)[number];

export interface Entry {
  id: string;
  group: 'Work' | 'Projects' | 'School';
  side: Side;
  /** The label beside the chip. */
  label: string;
  sub: string;
  /** What I used there, for the skill buttons. Leave an area out if it doesn't apply. */
  used: Partial<Record<Area, string>>;
  title: string;
  role: string;
  when: string;
  text: string;
  points?: string[];
  facts?: { value: string; label: string }[];
  tools?: string[];
  team?: string;
  quote?: { text: string; from: string };
  list?: { name: string; text: string; href?: string }[];
  picture?: { src: ImageMetadata; alt: string };
  video?: string;
  links?: { label: string; href: string }[];
}

type Label = Pick<Entry, 'label' | 'sub' | 'used'>;
const work: Record<string, Label> = {
  'magnet-forensics': { label: 'Magnet Forensics', sub: 'Software developer, 2026', used: { Software: 'C#, .NET, Blazor', Cloud: 'AWS, Terraform' } },
  geotab: { label: 'Geotab', sub: 'Full stack developer, 2026', used: { Software: 'C#, TypeScript, React, SQL', Cloud: 'Google Cloud' } },
  'liftwerx-vr': { label: 'LiftWerx', sub: 'VR developer, 2025', used: { Software: 'C#', '3D': 'Unity, Blender, SolidWorks' } },
  cooperators: { label: 'The Co-operators', sub: 'Systems developer, 2024', used: { Software: 'REST APIs, databases', Cloud: 'AWS Lambda' } },
  dematic: { label: 'Dematic', sub: 'Front-end developer, 2023 and 2024', used: { Software: 'HTML, CSS', '3D': '2D and 3D lessons' } },
};
/** In the order they run down the page, strongest hardware first. */
const projectLabels: Record<string, Label> = {
  chrysalis: { label: 'Chrysalis', sub: 'Neural network on a tiny FPGA, 2026', used: { Hardware: 'SystemVerilog, iCE40, nextpnr' } },
  tellme: { label: 'TeLLMe', sub: 'Language model accelerator, 2026', used: { Hardware: 'SystemVerilog, cocotb, Vivado' } },
  bert: { label: 'Integer-only BERT', sub: 'Transformer block in hardware, 2025', used: { Hardware: 'SystemVerilog, PYNQ, Vivado' } },
  kernel: { label: 'Real-time kernel', sub: 'Written from scratch, 2025', used: { Systems: 'C, ARMv7 assembly' } },
  clearcourse: { label: 'ClearCourse AI', sub: 'Course site, 2026', used: { Software: 'TypeScript, Next.js, SQL' } },
  'sw1ft-shot': { label: 'Sw1ft Shot', sub: 'Unreal Engine game, 2024', used: { Software: 'C++', '3D': 'Unreal Engine 5' } },
};

const side = (id: string) => {
  const b = blocks.find((b) => b.id === id);
  if (!b) throw new Error(`"${id}" needs a block on the chip in src/chip/floorplan.ts`);
  return b.side;
};

export async function entries(): Promise<Entry[]> {
  const pages = new Set((await jobPages()).map((p) => p.id));
  const projects = await projectsInOrder();
  const fromJobs = jobs.map((j): Entry => ({
    id: j.id, group: 'Work', side: side(j.id), ...work[j.id], title: j.company, role: j.title.replace(', two terms', ''), when: j.dates, text: j.story,
    points: j.points, quote: j.quote, tools: j.tools,
    picture: j.id === 'liftwerx-vr' ? { src: turbine, alt: 'Joshwyn in a helmet and harness, sitting beside a green crane on top of a wind turbine in Texas' } : undefined,
    links: pages.has(j.id) ? [{ label: 'Read the full story', href: `/work/${j.id}/` }] : undefined,
  }));
  const fromProjects = Object.keys(projectLabels).map((id): Entry => {
    const { data: p } = projects.find((p) => p.id === id) as CollectionEntry<'projects'>;
    return {
      id, group: 'Projects', side: side(id), ...projectLabels[id], title: p.title, role: p.role, when: p.when, text: p.story ?? p.summary, facts: p.facts, tools: p.tools,
      picture: p.cover && { src: p.cover, alt: p.coverAlt }, video: id === 'sw1ft-shot' ? '/media/sw1ft-shot.mp4' : undefined,
      links: [{ label: 'Read the full project', href: `/projects/${id}/` }, ...(p.link ? [p.link] : [])],
    };
  });
  const missing = projects.filter((p) => !projectLabels[p.id]);
  if (missing.length) throw new Error(`Give "${missing[0].id}" a label in src/data/entries.ts`);
  const [waturbine, tennis] = leadership;
  return [
    ...fromJobs,
    ...fromProjects,
    {
      id: 'more', group: 'Projects', side: 'right', label: 'Seven more', sub: 'RISC-V, Tenstorrent, MPI and others',
      used: { Hardware: 'Verilog, SystemVerilog, 7 nm flow', Systems: 'TT-Metal, C, MPI', Software: 'Python' },
      title: 'Seven more projects', role: 'Mostly coursework', when: '', text: 'Smaller pieces of hardware and software. Ask me about any of them.', list: more,
    },
    {
      id: 'waterloo', group: 'School', side: 'bottom', label: 'University of Waterloo', sub: 'Computer engineering, 2022 to 2027',
      used: { Hardware: 'Digital and AI hardware', Systems: 'Operating systems, compilers', Software: 'Deep learning, security' },
      title: education.school, role: education.degree, when: 'September 2022 to April 2027',
      text: "I'm in my last year of computer engineering. I've had Excellent Standing for five terms in a row and got Term Distinction in 4A.",
      list: [
        { name: 'Hardware', text: 'AI/ML hardware, digital hardware systems, computer architecture' },
        { name: 'Systems', text: 'Real-time operating systems, compilers, computer security' },
        { name: 'Machine learning', text: 'Deep learning, computational intelligence' },
      ],
    },
    {
      id: 'awards', group: 'School', side: 'bottom', label: 'Awards', sub: 'Academic All-Canadian', used: {},
      title: 'Awards', role: 'Academics and varsity athletics', when: '2022 to 2026',
      text: 'I was named a U SPORTS Academic All-Canadian for 2025–26, with a commendation from the Governor General.',
      list: awards.map((a) => ({ name: a.name, text: `${a.when}. ${a.note}.` })),
    },
    {
      id: 'tennis', group: 'School', side: 'bottom', label: 'Varsity tennis', sub: 'Player and certified coach', used: {},
      title: tennis.company, role: tennis.title, when: tennis.when, text: "I play for the Waterloo men's team while taking a full engineering course load.", points: tennis.points,
    },
    {
      id: 'waturbine', group: 'School', side: 'bottom', label: 'WATurbine', sub: 'Power team lead, 2025 to 2026', used: { Hardware: 'Circuit boards in Altium' },
      title: 'WATurbine', role: waturbine.title, when: waturbine.when, text: 'A student team that designs and builds a small wind turbine. I led the group that made its power electronics.', points: waturbine.points, tools: ['Altium Designer'],
    },
  ];
}
