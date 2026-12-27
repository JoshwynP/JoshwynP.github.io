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
  text: string;
  /** What to try in the scene. */
  hint?: string;
  links?: { label: string; href: string }[];
}

export const jobsIntro: Stop = {
  id: 'jobs', surface: 'sky', painted: ['Jobs'], short: 'Start', title: 'Jobs',
  text: "I've done six co-op terms at five companies. This goes through them in order, from training lessons in 2023 to forensic software in 2026.",
  hint: 'Click a court to jump to it.',
  links: [{ label: 'Start with Dematic', href: '#dematic' }, { label: 'Skip to the list', href: '#list' }],
};
export const jobsNext: Stop = {
  id: 'next', surface: 'clay', painted: ["What's", 'next'], short: 'Next', year: '2027', title: "What's next", when: 'From April 2027',
  text: "I graduate in April 2027 and I'm looking for full-time work in hardware or software.",
  hint: 'Click the lamp, laptop or chair.',
  links: [{ label: 'Get in touch', href: '#contact' }, { label: 'Resume', href: '/resume/' }],
};
export const projectsIntro: Stop = {
  id: 'projects', surface: 'pink', painted: ['Projects'], short: 'Start', title: 'Projects',
  text: "I started with a game in 2024. Since then I've worked my way down to the hardware, and now I'm fitting a neural network onto a tiny chip.",
  hint: 'Click a court to jump to it.',
  links: [{ label: 'Start with Sw1ft Shot', href: '#sw1ft-shot' }, { label: 'Skip to the list', href: '#list' }],
};

export const school: Stop[] = [
  {
    id: 'school', surface: 'grass', painted: ['School'], short: 'Start', title: 'School',
    text: 'I study computer engineering at the University of Waterloo. This is my degree so far, with the tennis, the wind turbine and the awards that came along the way.',
    hint: 'Click a court to jump to it.',
    links: [{ label: 'Start in 2022', href: '#waterloo' }, { label: 'Skip to the list', href: '#list' }],
  },
  {
    id: 'waterloo', surface: 'lilac', painted: ['Waterloo'], short: 'Waterloo', year: '2022', title: 'Waterloo', when: 'September 2022',
    text: "I started computer engineering at Waterloo with a President's Scholarship of Distinction. The campus belongs to the geese.",
    hint: 'Click the court to hit the ball and the goose will go after it.',
  },
  {
    id: 'classes', surface: 'clay', painted: ['Classes'], short: 'Classes', year: '2023', title: 'Classes', when: 'Second year to now',
    text: "Most of my hardware projects started in a class. I've had Excellent Standing five terms in a row, and Term Distinction in 4A.",
    hint: 'Pull out a book to see what came from it.',
  },
  {
    id: 'tennis', surface: 'sky', painted: ['Varsity', 'tennis'], short: 'Tennis', year: '2024', title: 'Varsity tennis', when: 'September 2024 to now',
    text: "I made the Waterloo men's team and play in the OUA and U SPORTS. I'm also a certified Level 1 coach in tennis and skiing.",
    hint: 'Press Play, then move the racket to keep the rally going.',
  },
  {
    id: 'waturbine', surface: 'pink', painted: ['WATurbine'], short: 'WATurbine', year: '2025', title: 'WATurbine', when: 'September 2025 to August 2026',
    text: 'I led the power team on a student-built wind turbine. We designed the circuit boards that charge the battery as fast as the wind allows, and stop before it overcharges.',
    hint: 'Make some wind and fill the battery.',
  },
  {
    id: 'awards', surface: 'dusk', painted: ['Awards'], short: 'Awards', year: '2026', title: 'Awards', when: '2025 to 2026',
    text: 'Most of these are for keeping my grades up while playing varsity. The biggest is U SPORTS Academic All-Canadian, which came with a commendation from the Governor General.',
    hint: 'Click an award to see what it is.',
  },
  {
    id: 'graduation', surface: 'grass', painted: ['April', '2027'], short: 'Graduation', year: '2027', title: 'Graduation', when: 'April 2027',
    text: "That's when I finish my degree. My capstone, Chrysalis, is the last big piece of it.",
    hint: 'Throw the caps.',
    links: [{ label: 'See Chrysalis', href: '/projects/chrysalis/' }, { label: 'Get in touch', href: '#contact' }],
  },
];
