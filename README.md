# Joshwyn Parekh, portfolio

Source for [joshwynp.github.io](https://joshwynp.github.io). The home page opens with a short scroll through how I got here: a game, VR training, a real wind turbine and the chip I'm working on now.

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

Copy a file in `src/content/projects/` and change it. The fields at the top set the title, summary, dates and tools. `layer` decides its colour and which group it sits in on the Work page: `screen`, `data`, `engine`, `kernel`, `logic`, `chip` or `world`. The page, the lists and the previous/next links build themselves.

Set `featured: true` for the three large panels on the home page. Those panels are laid out by hand in `src/pages/index.astro`.

## Other updates

| To change | Edit |
|---|---|
| Jobs, awards, skills, small projects | `src/data/experience.ts` (feeds Work, Resume and the home page) |
| Email and profile links | `src/data/site.ts` |
| Opening captions and home page text | `src/pages/index.astro` |
| Opening pictures | `src/assets/story/` |
| What moves as you scroll | `src/scripts/story.ts` |
| Layer names and colours | `src/data/layers.ts` |

The chip floorplan is real placement data from the Chrysalis FPGA build, stored in `src/data/tiles.json`. The kernel page works out its schedule in `src/scripts/edf.ts`.

## Deployment

A push to `main` builds the site and publishes `dist/` to the `gh-pages` branch.
