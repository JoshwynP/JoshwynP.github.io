// Words that appear on things in the 3D scenes, shared by the scenes and the pages.

/** The stack of books on the School page. A book can point to what I made in that class. */
export const books: { title: string; note: string; href?: string; label?: string }[] = [
  { title: 'Compilers', note: 'Compilers: turning code into something a processor can run.' },
  { title: 'Computer architecture', note: 'Computer architecture: we built a five-stage RISC-V processor in Verilog.', href: '/projects/#smaller', label: 'See the smaller projects' },
  { title: 'Real-time systems', note: 'Real-time operating systems: my lab group wrote a kernel from scratch.', href: '/projects/kernel/', label: 'See the kernel' },
  { title: 'Digital hardware', note: 'Digital hardware systems: I built part of a language model on an FPGA.', href: '/projects/bert/', label: 'See the BERT block' },
  { title: 'Security', note: 'Computer security.' },
  { title: 'AI hardware', note: 'AI hardware: five of us rebuilt a language model accelerator.', href: '/projects/tellme/', label: 'See TeLLMe' },
  { title: 'Deep learning', note: 'Computational intelligence and deep learning.' },
];

/** Flip cards for ClearCourse. The rules belong to a made-up course. */
export const cards = [
  { label: 'Brainstorm', rule: 'Allowed' },
  { label: 'Fix grammar', rule: 'Allowed' },
  { label: 'Debug code', rule: 'Ask first' },
  { label: 'Summarize', rule: 'Ask first' },
  { label: 'Write essay', rule: 'Not allowed' },
  { label: 'Quiz help', rule: 'Not allowed' },
] as const;

/** The awards as they appear on their stands, in the order of `awards` in experience.ts. */
export const stands = ['All-Canadian', 'OUA', 'Athlete Award', 'Distinction', 'Scholarship'];

export const weights = ['-1', '0', '+1'];

/** Every word a scene needs, by scene. src/lib/scene.ts turns them into outlines. */
export const words: Record<string, readonly string[]> = {
  classes: books.map((b) => b.title),
  clearcourse: cards.flatMap((c) => [c.label, c.rule]),
  awards: stands,
  tellme: weights,
  fork: ['Jobs', 'Projects', 'School'],
};

/** The buttons under a scene's text. They do the same things as clicking in the scene. */
export const buttons: Record<string, string[]> = {
  dematic: ['Push a parcel'],
  cooperators: ['Ring the bell'],
  'liftwerx-vr': ['Add the next part'],
  geotab: ['Check the next part'],
  'magnet-forensics': ['Find one'],
  next: ['Spin the chair'],
  'sw1ft-shot': ['Play'],
  kernel: ['Give it more work', 'Reset'],
  bert: ['Send a wave'],
  tellme: ['Change a weight', 'New inputs'],
  clearcourse: ['Flip a card'],
  chrysalis: ['Sparrow', 'Talking', 'Traffic'],
  waterloo: ['Honk'],
  classes: ['Next book'],
  tennis: ['Play'],
  waturbine: ['Make some wind'],
  awards: ['Next award'],
  graduation: ['Throw the caps'],
};
