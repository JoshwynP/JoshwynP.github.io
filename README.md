# Joshwyn Parekh, portfolio

Source for [joshwynp.github.io](https://joshwynp.github.io). The site is painted tennis courts in 3D. The home page leads to three stories, one each for work, projects and school. In a story every stop is a court with something on it to try, and a ball bounces across from one to the next as you scroll.

Built with [Astro](https://astro.build), [three.js](https://threejs.org) and plain TypeScript. Every page is static HTML. The 3D loads after the page does, and visitors who have JavaScript off, no WebGL or reduced motion turned on get pictures of the scenes instead.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # writes dist/
npm run check    # type checks
```

Needs Node 22.23 or newer.

## Add a stop

Each story builds itself from its data: the courts, the timeline along the bottom, the opening court with a tile for everything, and the list underneath.

| Story | Where its stops come from |
|---|---|
| Work | `jobs` in `src/data/experience.ts`, newest first. The story runs through them in reverse |
| Projects | One file per project in `src/content/projects/`, sorted by `order`, oldest first |
| School | `school` in `src/data/story.ts`, in order |

Every stop has an `id`, a court colour (`surface`: `clay`, `pink`, `sky`, `lilac`, `grass`, `dusk` or `bottle`), a title, a short name and year for the timeline, and two or three sentences of text.

A new project only needs its `.mdx` file. Copy one and change it, and its page and card appear too. Its `cover` picture is shown on a big screen until you make something of its own for it.

A job can have a page as well. Give its `.mdx` file `job: true`, name the file after the job's `id`, and set `page: true` on the job.

## Make something for a stop

1. Add a file to `src/scene/pieces/` and list it by the stop's `id` in `src/scene/pieces/index.ts`. The `Piece` type in `src/scene/kit.ts` explains what a piece can do: react to scrolling, be clicked, show a line in the corner or run a small game.
2. Give it a control or two (`controls`). They're the small outlined buttons beside the stop's links, like Ring the bell or Flip a card.
3. Add any words that appear on its objects to `src/data/props.ts`.
4. Take a picture of it with `scripts/stills.mjs` for the cards and the version without 3D. Instructions are at the top of that file.

A few rules keep the stops consistent:

- Nothing floats over the scenes, and the text never explains what to click.
- Everything a visitor can click also has a control, for keyboards and screen readers.
- Only the home page lets visitors hit the ball. Everywhere else it stays out of the way until they scroll.
- If they scroll past without touching anything, the scene finishes on its own. After that its control says Start again.
- `update` gets called with `p` going both ways, so a scene has to be able to run backwards.

## Other updates

| To change | Edit |
|---|---|
| Awards, skills, courses, small projects | `src/data/experience.ts` (feeds the stories and Resume) |
| First and last stops of the Work and Projects stories | `src/data/story.ts` |
| Home page text | `src/pages/index.astro` |
| Email and profile links | `src/data/site.ts` |
| Colours | `src/data/surfaces.ts` for the 3D courts, `src/styles/global.css` for the pages |
| Camera, ball and court layout | `src/scene/world.ts` |
| Scrolling, clicking and games | `src/scene/run.ts` |
| Resume PDF | Open `/resume/`, print to PDF and save it as `public/joshwyn-parekh-resume.pdf` |

The blocks in the Chrysalis scene are real placement data from the FPGA build, stored in `src/data/tiles.json`. The kernel page works out its schedule in `src/scripts/edf.ts`.

## Deployment

A push to `main` builds the site and publishes `dist/` to the `gh-pages` branch.
