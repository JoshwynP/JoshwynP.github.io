# Joshwyn Parekh, portfolio

Source for [joshwynp.github.io](https://joshwynp.github.io). The home page is a ski run. It starts on a summit, and scrolling skis down past jobs, then projects, then school, with each one named beside a peak. Scrolling back up climbs.

The mountains are real. They are the Bugaboos in British Columbia, built from the government's laser survey, with about 76,000 trees standing close to where the survey found them.

Built with [Astro](https://astro.build), [three.js](https://threejs.org) and plain TypeScript. Every page is static HTML. The mountain loads after the page does, and visitors with JavaScript off, no WebGL or reduced motion turned on get photographs of the same places instead.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # writes dist/
npm run check    # type checks
```

Needs Node 22.23 or newer.

## Update the content

| To change | Edit |
|---|---|
| Jobs, awards, skills, courses, small projects | `src/data/experience.ts` |
| A project | Its file in `src/content/projects/` |
| School stops on the run | `src/data/run.ts` |
| Home page text | `src/pages/index.astro` |
| Email and profile links | `src/data/site.ts` |
| Colours and type | `src/styles/global.css` |
| Resume PDF | Open `/resume/`, print to PDF and save it as `public/joshwyn-parekh-resume.pdf` |

## Add a stop

1. Add the job to `jobs` in `src/data/experience.ts`, or copy a project file in `src/content/projects/` and change it. A job can have its own page too: give its `.mdx` file `job: true`, name the file after the job's `id`, and set `page: true` on the job.
2. Give it a place in `src/mountain/stops.ts`: how many metres down the run it is, and which peak its name hangs from. Stops have to stay in the same order as the content. `scripts/mountain/frame.py` lists peaks that fit in a picture with the skier. The camera works itself out from there.
3. Take its photograph with `scripts/stills.mjs`. The inside pages use these.

## How the mountain works

| File in `src/mountain/` | What it does |
|---|---|
| `run.ts` | Turns scrolling into skiing, and moves the skier, camera and names |
| `stops.ts` | Where each stop is |
| `stage.ts` | Loads everything, draws it and casts shadows |
| `terrain.ts`, `sky.ts`, `trees.ts`, `skier.ts`, `snow.ts` | One part of the picture each |
| `glsl.ts`, `detail.ts` | Light, haze, and the close-up rock and snow |

The files it loads are in `public/mountain/`, about 7 MB for computers and 4 MB for phones. `scripts/mountain/` makes them, and its README explains how.

The chip on the Chrysalis page is real placement data from the FPGA build, in `src/data/tiles.json`. The kernel page works out its schedule in `src/scripts/edf.ts`.

## Deployment

A push to `main` builds the site and publishes `dist/` to the `gh-pages` branch.

## Credit

Contains information licensed under the [Open Government Licence – Canada](https://open.canada.ca/en/open-government-licence-canada): High Resolution Digital Elevation Model and Medium Resolution Digital Elevation Model, Natural Resources Canada.
