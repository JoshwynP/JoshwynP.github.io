// The stops in the School story, and the opening and closing stops of the others.
// The Jobs story comes from experience.ts and the Projects story from src/content/projects.
import type { SurfaceId } from './surfaces';

export interface Stop {
  id: string;
  surface: SurfaceId;
  /** The name as it is painted on the court, one entry per line. Keep each line short. */
  painted: string[];
  /** Name and year on the timeline. */
  short: string;
  year?: string;
  title: string;
  when?: string;
  /** A larger line above the text. */
  lead?: string;
  text: string;
  links?: { label: string; href: string }[];
}

export const jobsIntro: Stop = {
  id: 'jobs', surface: 'sky', painted: ['Jobs'], short: 'Start', title: 'Jobs',
  text: "I've done six co-op terms at five companies, all in software. They started with training tools at Dematic in 2023, and the latest was forensic software at Magnet Forensics.",
  links: [{ label: 'Start in 2023', href: '#dematic' }, { label: 'Go to the latest', href: '#magnet-forensics' }, { label: 'Full list', href: '#list' }],
};
export const jobsNext: Stop = {
  id: 'next', surface: 'clay', painted: ["What's", 'next'], short: 'Next', year: '2027', title: "What's next", when: 'From April 2027',
  text: "I graduate in April 2027 and I'm looking for a full-time job in hardware or software.",
  links: [{ label: 'Get in touch', href: '#contact' }, { label: 'Resume', href: '/resume/' }],
};
export const projectsIntro: Stop = {
  id: 'projects', surface: 'pink', painted: ['Projects'], short: 'Start', title: 'Projects',
  text: "Most of these are digital hardware, including hardware that runs language models. Right now I'm fitting a neural network onto a very small FPGA for my capstone, Chrysalis.",
  links: [{ label: 'Start in 2024', href: '#sw1ft-shot' }, { label: 'Go to the latest', href: '#chrysalis' }, { label: 'Full list', href: '#list' }],
};

export const school: Stop[] = [
  {
    id: 'school', surface: 'grass', painted: ['School'], short: 'Start', title: 'School',
    text: "I'm in my last year of computer engineering at the University of Waterloo. I also play varsity tennis, and I led the power team at WATurbine.",
    links: [{ label: 'Start in 2022', href: '#waterloo' }, { label: 'Full list', href: '#list' }],
  },
  {
    id: 'waterloo', surface: 'lilac', painted: ['Waterloo'], short: 'Waterloo', year: '2022', title: 'Waterloo', when: 'September 2022',
    text: "I started computer engineering at Waterloo with a President's Scholarship of Distinction.",
  },
  {
    id: 'classes', surface: 'clay', painted: ['Classes'], short: 'Classes', year: '2023', title: 'Classes', when: 'Second year to now',
    text: "Most of my hardware projects started in a class. I've had Excellent Standing for five terms in a row and got Term Distinction in 4A.",
  },
  {
    id: 'tennis', surface: 'sky', painted: ['Varsity', 'tennis'], short: 'Tennis', year: '2024', title: 'Varsity tennis', when: 'September 2024 to now',
    text: "I play for the Waterloo men's team in the OUA and U SPORTS. I'm also a certified Level 1 coach in tennis and skiing.",
  },
  {
    id: 'waturbine', surface: 'pink', painted: ['WATurbine'], short: 'WATurbine', year: '2025', title: 'WATurbine', when: 'September 2025 to August 2026',
    text: "I led the power team on a student-built wind turbine. We designed the boards that charge its battery and stop the charging when it's full.",
  },
  {
    id: 'awards', surface: 'dusk', painted: ['Awards'], short: 'Awards', year: '2026', title: 'Awards', when: '2025 to 2026',
    text: 'I was named a U SPORTS Academic All-Canadian for 2025‑26, with a commendation from the Governor General. The rest are for grades too, some of them for athletes.',
  },
  {
    id: 'graduation', surface: 'grass', painted: ['April', '2027'], short: 'Graduation', year: '2027', title: 'Graduation', when: 'April 2027',
    text: "I finish my degree in April 2027. Until then I'm working on Chrysalis, my capstone project.",
    links: [{ label: 'See Chrysalis', href: '/projects/chrysalis/' }, { label: 'Get in touch', href: '#contact' }],
  },
];
