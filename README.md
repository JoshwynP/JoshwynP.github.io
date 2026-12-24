# Joshwyn Parekh, portfolio

Source for [joshwynp.github.io](https://joshwynp.github.io). The home page is one scroll down "the whole stack": screen, data, engine, kernel, logic, chip, world.

Built with [Astro](https://astro.build) and plain TypeScript. Pages are static HTML, so the site loads quickly and still reads properly without JavaScript.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # writes dist/
npm run check    # type checks
```

Needs Node 22.23 or newer.

## Add a project

Copy a file in `src/content/projects/` and change it. The fields at the top set the title, summary, dates and tools. `layer` decides its colour and where it sits in the stack: `screen`, `data`, `engine`, `kernel`, `logic`, `chip` or `world`. The page, the lists and the up/down links build themselves.

Set `featured: true` for the three large panels on the home page. Those panels are laid out by hand in `src/pages/index.astro`.

## Other updates

| To change | Edit |
|---|---|
| Jobs, awards, skills, small projects | `src/data/experience.ts` (feeds Work, Resume and the home page) |
| Email and profile links | `src/data/site.ts` |
| Home page text | `src/pages/index.astro` |
| The scroll pictures | `src/scripts/story.ts` |
| Layer names and colours | `src/data/layers.ts` |

The chip floorplan is real placement data from the Chrysalis FPGA build, stored in `src/data/tiles.json`. The kernel timeline is a real schedule worked out by `src/scripts/edf.ts`. The screen, data, engine and logic pictures are illustrations.

## Deployment

A push to `main` builds the site and publishes `dist/` to the `gh-pages` branch.
