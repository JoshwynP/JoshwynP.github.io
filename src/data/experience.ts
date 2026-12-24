import type { LayerId } from './layers';

export interface Job {
  company: string;
  title: string;
  when: string;
  place: string;
  layer: LayerId;
  points: string[];
  project?: string; // file name of a project page, without .mdx
}

export const jobs: Job[] = [
  {
    company: 'Magnet Forensics',
    title: 'Software Developer Co-op, Artifacts Platform',
    when: 'Sep to Dec 2026',
    place: 'Waterloo, ON',
    layer: 'engine',
    project: 'magnet-forensics',
    points: [
      'Validated the move of chat evidence to a new forensic engine, tracing differences across the engine, loader and test harness to their root causes and fixing them.',
      'Designed a shared C# data model for web browsing evidence, backed by unit, mutation and regression tests.',
      'Led the redesign of an internal Blazor and AWS catalogue of forensic artifacts, adding a query language, a connections graph and a coverage view.',
    ],
  },
  {
    company: 'Geotab',
    title: 'Full Stack Software Developer Co-op',
    when: 'Jan to Apr 2026',
    place: 'Waterloo, ON',
    layer: 'data',
    points: [
      'Built data pipelines in C#, .NET and PostgreSQL that process real-time fleet telematics for California emissions compliance.',
      'Rebuilt the driver vehicle inspection screens for tablets in TypeScript and React, working from Figma designs.',
      'Improved backend queries and front-end state management across the inspections platform on Google Cloud.',
    ],
  },
  {
    company: 'LiftWerx',
    title: 'Virtual Reality Developer Co-op',
    when: 'May to Aug 2025',
    place: 'Cambridge, ON',
    layer: 'world',
    project: 'liftwerx-vr',
    points: [
      'Built interactive VR training in Unity and C# that walks technicians through wind turbine crane work.',
      'Travelled to Texas to work with technicians, then added chapters and a free-practice sandbox based on what they asked for.',
      'Prepared 3D equipment and environments in SolidWorks, Blender and Unity.',
    ],
  },
  {
    company: 'The Co-operators',
    title: 'Associate Systems Software Developer Co-op',
    when: 'Sep to Dec 2024',
    place: 'Guelph, ON',
    layer: 'data',
    points: [
      'Led a company-wide automated notification system from design through deployment and maintenance.',
      'Built an AWS query assistant with Lambda and REST APIs that retrieves and validates database records.',
    ],
  },
  {
    company: 'Dematic',
    title: 'Front-End Instructional Developer Co-op, two terms',
    when: 'Jan to Apr 2024, May to Aug 2023',
    place: 'Waterloo, ON',
    layer: 'screen',
    points: [
      'Built responsive interfaces for internal technical training.',
      'Worked with engineers to turn complex workflows into interactive 2D and 3D lessons.',
    ],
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
      'Compete at the OUA and U SPORTS level alongside a full engineering course load.',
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
export const more: { name: string; layer: LayerId; text: string; href?: string }[] = [
  { name: 'The Finals stat tracker', layer: 'screen', text: 'A Python desktop app that reads the end-of-round scoreboard with text recognition and keeps a running record of your games.', href: 'https://github.com/JoshwynP/The-Finals-Statistics-Tracker-Application' },
  { name: 'Distributed systems', layer: 'data', text: 'Parallel matrix multiplication with MPI, and a Spark job that splits long articles into sentence-aware chunks for a language model.' },
  { name: 'Matrix multiply, two ways', layer: 'engine', text: 'Hand-vectorized for an AMD EPYC processor, then rewritten for many cores of a Tenstorrent Wormhole accelerator.' },
  { name: 'Particle classifier', layer: 'logic', text: 'A small neural network in SystemVerilog that sorts particle jets, modelled on the triggers that filter collisions at CERN.' },
  { name: 'Six-format dot-product unit', layer: 'logic', text: 'One circuit that multiplies and adds in six number formats, taken through a 7 nm chip design flow.' },
  { name: 'RISC-V processor', layer: 'chip', text: 'A five-stage pipelined core in Verilog, targeting a PYNQ-Z1 FPGA board. Built with Daniel Dupuis and Ryan Ellis.' },
];
