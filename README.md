# Joshwyn Parekh, portfolio

Source for [joshwynp.github.io](https://joshwynp.github.io). The home page is a microchip on a circuit board, and the chip is my resume. Every block on it is a job, a project or something from school, wired out to its label. Opening one moves the camera in and shows the details beside it.

Built with [Astro](https://astro.build), [three.js](https://threejs.org) and plain TypeScript. Every page is static HTML. Without WebGL or JavaScript, the home page is the same resume as one long list.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # writes dist/
npm run check    # type checks
```

Needs Node 22.23 or newer.

## Where things are

| To change | Edit |
|---|---|
| Jobs, awards, skills, courses, smaller projects | `src/data/experience.ts` (feeds the chip and the resume page) |
| Labels beside the chip, and what each skill button lights up | `src/data/entries.ts` |
| Project and job pages | `src/content/projects/` (job pages have `job: true`) |
| Email and profile links | `src/data/site.ts` |
| Page colours and type | `src/styles/global.css` |
| Where blocks sit on the chip | `src/chip/floorplan.ts` |
| The pattern inside each block | `src/chip/cells.ts` |
| Metal colours and light | `src/chip/die.ts` |
| Package, board and traces | `src/chip/package.ts`, `src/chip/board.ts` |
| Camera, opening and closing, hover | `src/chip/run.ts` |

## Add a job or project

1. Add the job to `jobs` in `src/data/experience.ts`, or copy a project's `.mdx` file and change it. A job can have a page too: set `page: true` on it and add an `.mdx` file named after its `id`, with `job: true`.
2. Give it a label in `src/data/entries.ts`.
3. Give it a block with the same `id` in `src/chip/floorplan.ts`. Blocks are measured in hundredths of the chip's width. Make room by shrinking its neighbours.
4. Draw the inside of the block in `src/chip/cells.ts`. The patterns come from the work itself. BERT is its grid of multipliers, the kernel is a schedule it can run, and Chrysalis is the real placement of its logic cells (`src/data/tiles.json`).
5. With the dev server running, take the picture for its page with `node scripts/closeups.mjs <id>`.

The build stops with a message if a label or block is missing.

## Resume PDF

Open `/resume/` in Chrome, print to PDF on letter paper and save it as `public/joshwyn-parekh-resume.pdf`. It should fit on one page.

## Deployment

A push to `main` builds the site and publishes `dist/` to the `gh-pages` branch.
