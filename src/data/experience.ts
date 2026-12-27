import type { SurfaceId } from './surfaces';

export interface Job {
  /** Also the name of its 3D scene in src/scene/pieces. */
  id: string;
  company: string;
  title: string;
  when: string;
  place: string;
  points: string[];
  /** Court colour, painted name, and the name and year on the timeline. */
  surface: SurfaceId;
  painted: string[];
  short: string;
  year: string;
  /** Dates in full, and the text for its stop in the story. */
  dates: string;
  story: string;
  hint: string;
  /** True when src/content/projects has a page with the same id. */
  page?: boolean;
  /** From my manager's end of term review. */
  quote?: { text: string; from: string };
}

/** Newest first. The story on the Jobs page runs the other way. */
export const jobs: Job[] = [
  {
    id: 'magnet-forensics',
    company: 'Magnet Forensics',
    title: 'Software Developer Co-op, Artifacts Platform',
    when: 'Sep to Dec 2026',
    place: 'Waterloo, ON',
    points: [
      'Validated the move of chat evidence to a new forensic engine, tracing differences across the engine, loader and test harness to their root causes and fixing them.',
      'Designed a shared C# data model for web browsing evidence, backed by unit, mutation and regression tests.',
      'Led the redesign of an internal Blazor and AWS catalogue of forensic artifacts, adding a query language, a connections graph and a coverage view.',
    ],
    surface: 'sky', painted: ['Magnet', 'Forensics'], short: 'Magnet', year: '2026',
    dates: 'September to December 2026',
    story: 'On my latest co-op I moved chat evidence to a new forensic engine. A lot of records went missing at first, so I tracked down why, one cause at a time.',
    hint: 'The white outlines are missing records. Click them to bring them back.',
    page: true,
  },
  {
    id: 'geotab',
    company: 'Geotab',
    title: 'Full Stack Software Developer Co-op',
    when: 'Jan to Apr 2026',
    place: 'Waterloo, ON',
    points: [
      'Built data pipelines in C#, .NET and PostgreSQL that process real-time fleet telematics for California emissions compliance.',
      'Rebuilt the driver vehicle inspection screens for tablets in TypeScript and React, working from Figma designs.',
      'Improved backend queries and front-end state management across the inspections platform on Google Cloud.',
    ],
    surface: 'pink', painted: ['Geotab'], short: 'Geotab', year: '2026',
    dates: 'January to April 2026',
    story: "In January I joined Geotab, which tracks trucks and other fleet vehicles. I rebuilt the tablet screens drivers use to inspect their truck, and built pipelines that check live truck data against California's emissions rules.",
    hint: 'Inspect the truck by clicking the yellow rings.',
  },
  {
    id: 'liftwerx-vr',
    company: 'LiftWerx',
    title: 'Virtual Reality Developer Co-op',
    when: 'May to Aug 2025',
    place: 'Cambridge, ON',
    points: [
      'Built interactive VR training in Unity and C# that walks technicians through wind turbine crane work.',
      'Travelled to Texas to work with technicians, then added chapters and a free-practice sandbox based on what they asked for.',
      'Prepared 3D equipment and environments in SolidWorks, Blender and Unity.',
    ],
    surface: 'grass', painted: ['LiftWerx'], short: 'LiftWerx', year: '2025',
    dates: 'May to August 2025',
    story: "Then I was back to making training, this time in VR. I built lessons that teach crews to put a crane on top of a wind turbine, and went up a real one in Texas. That's me on top.",
    hint: 'Build the crane by clicking the yellow part.',
    page: true,
    quote: { text: 'Your critical insights and the reliability of your word are invaluable to any workplace.', from: 'Andre Larocque, LiftWerx' },
  },
  {
    id: 'cooperators',
    company: 'The Co-operators',
    title: 'Associate Systems Software Developer Co-op',
    when: 'Sep to Dec 2024',
    place: 'Guelph, ON',
    points: [
      'Led a company-wide automated notification system from design through deployment and maintenance.',
      'Built an AWS query assistant with Lambda and REST APIs that retrieves and validates database records.',
    ],
    surface: 'lilac', painted: ['The Co-', 'operators'], short: 'Co-operators', year: '2024',
    dates: 'September to December 2024',
    story: 'Next was The Co-operators, an insurance company. I led a notification system that reaches the whole company, from the first design to keeping it running.',
    hint: 'Ring the bell to send one out.',
    quote: { text: "Overall, Joshwyn was great to work with and it makes me very open to considering hiring another student in the future if they're anywhere near Joshwyn's dedication.", from: 'Linda Nguyen, The Co-operators' },
  },
  {
    id: 'dematic',
    company: 'Dematic',
    title: 'Front-End Instructional Developer Co-op, two terms',
    when: 'Jan to Apr 2024, May to Aug 2023',
    place: 'Waterloo, ON',
    points: [
      'Built responsive interfaces for internal technical training.',
      'Worked with engineers to turn complex workflows into interactive 2D and 3D lessons.',
    ],
    surface: 'clay', painted: ['Dematic'], short: 'Dematic', year: '2023',
    dates: 'May to August 2023 and January to April 2024',
    story: 'Dematic builds the conveyors and sorters inside warehouses. For my first two co-op terms I worked with its engineers to turn complicated procedures into interactive 2D and 3D lessons.',
    hint: 'Click a parcel and it takes the next chute. Match the colours.',
    quote: { text: 'Joshwyn is a terrific employee. I would rehire him in a heartbeat.', from: 'Maureen Barrow, Dematic' },
  },
];

export const leadership = [
  {
    company: 'WATurbine',
    title: 'Power Team Lead',
    when: 'Sep 2025 to Aug 2026',
    points: [
      'Led the design of a charge controller and custom circuit boards in Altium for a small wind turbine. The controller keeps the turbine at its most productive operating point.',
      'Designed the power distribution to handle changing wind, lost loads and battery overcharge using live sensor feedback.',
    ],
  },
  {
    company: "Waterloo Men's Tennis",
    title: 'Varsity athlete and certified Level 1 coach',
    when: 'Sep 2024 to present',
    points: [
      'Compete in the OUA and U SPORTS while taking a full engineering course load.',
      'Coach youth and adults, with Level 1 certification in tennis and skiing.',
    ],
  },
];

export const awards = [
  { name: 'U SPORTS Academic All-Canadian', when: '2025–26', note: 'With a Governor General’s commendation' },
  { name: 'OUA Academic Achievement Award', when: '2025–26', note: "Men's tennis" },
  { name: "President's Athlete Award, Academic Honour Roll", when: '2025, 2026', note: 'University of Waterloo' },
  { name: 'Term Distinction', when: '4A term', note: 'Excellent Standing for five consecutive terms' },
  { name: "President's Scholarship of Distinction", when: 'On entrance', note: 'University of Waterloo' },
];

export const education = {
  school: 'University of Waterloo',
  degree: 'BASc in Computer Engineering, Honours, Co-op',
  when: 'Sep 2022 to Apr 2027',
  courses:
    'AI/ML hardware, digital hardware systems, computer architecture, real-time operating systems, compilers, computer security, computational intelligence, deep learning',
};

export const skills = [
  { name: 'Hardware', items: 'SystemVerilog, Verilog, VHDL, Lattice iCE40 with nextpnr, Xilinx PYNQ, Vivado, Verilator, cocotb, Altium Designer, LTspice, MATLAB' },
  { name: 'Systems', items: 'C, C++, ARMv7 assembly, Tenstorrent TT-Metal, Linux' },
  { name: 'Software', items: 'C#, .NET, Blazor, TypeScript, JavaScript, React, Node.js, Python, Kotlin, SQL, PostgreSQL' },
  { name: 'Cloud', items: 'AWS, Google Cloud, Azure DevOps, Terraform, Docker, Kubernetes, Git' },
  { name: '3D', items: 'Unity, Unreal Engine 5, Blender, SolidWorks' },
];

// Smaller pieces that don't need a page of their own.
export const more: { name: string; text: string; href?: string }[] = [
  { name: 'The Finals stat tracker', text: 'A Python desktop app that reads the end-of-round scoreboard with text recognition and keeps a running record of your games.', href: 'https://github.com/JoshwynP/The-Finals-Statistics-Tracker-Application' },
  { name: 'Distributed systems', text: 'Parallel matrix multiplication with MPI, and a Spark job that splits long articles into sentence-aware chunks for a language model.' },
  { name: 'Fast matrix multiplication', text: 'Hand-vectorized for an AMD EPYC processor, then rewritten for many cores of a Tenstorrent Wormhole accelerator.' },
  { name: 'Particle classifier', text: 'A small neural network in SystemVerilog that sorts particle jets, based on the ones that filter collisions at CERN.' },
  { name: 'Six-format dot-product unit', text: 'A circuit that multiplies and adds in six number formats. I took it through a 7 nm chip design flow.' },
  { name: 'Threaded image downloader', text: 'A C program that fetches the pieces of an image from several web servers at once, using pthreads and cURL, and puts them back together.' },
  { name: 'RISC-V processor', text: 'A five-stage pipelined core in Verilog, targeting a PYNQ-Z1 FPGA board. Built with Daniel Dupuis and Ryan Ellis.' },
];
