# Joshwyn Parekh, portfolio

Source for [joshwynp.github.io](https://joshwynp.github.io). The home page is a row of painted tennis courts in 3D. As you scroll, a ball bounces from one to the next, and each court has one of my projects on it.

Built with [Astro](https://astro.build), [three.js](https://threejs.org) and plain TypeScript. Every page is static HTML. The 3D loads after the page does, and visitors who have JavaScript off, no WebGL or reduced motion turned on get pictures of the scenes instead.

## Run it

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # writes dist/
npm run check    # type checks
```

Needs Node 22.23 or newer.

## Add a project

Copy a file in `src/content/projects/` and change it. The page, the lists and the link to the next project build themselves.

| Field | What it does |
|---|---|
| `title`, `summary`, `when`, `role`, `team`, `tools`, `link` | The text on the page and the cards |
| `painted` | The name painted on the court, one entry per line |
| `surface` | The court colour: `clay`, `pink`, `sky`, `lilac`, `grass`, `dusk` or `bottle` |
| `order` | Position in the lists, lowest first |
| `home` | Optional. Text for the home page. A project with this gets its own court in the scroll |
| `cover`, `coverAlt` | A picture. It's shown on a big screen in the 3D scene unless the project has its own object |

To give a project its own 3D object, add a file to `src/scene/pieces/` and list it in `src/scene/pieces/index.ts`. Then take a new picture of it for the cards with `scripts/stills.mjs` (instructions are at the top of that file).

## Other updates

| To change | Edit |
|---|---|
| Jobs, awards, skills, small projects | `src/data/experience.ts` (feeds Home, Work and Resume) |
| Email and profile links | `src/data/site.ts` |
| Colours | `src/data/surfaces.ts` for the 3D courts, `src/styles/global.css` for the pages |
| Home page text | `src/pages/index.astro` |
| Camera, ball and court layout | `src/scene/world.ts` |
| Resume PDF | Open `/resume/`, print to PDF and save it as `public/joshwyn-parekh-resume.pdf` |

The blocks in the Chrysalis scene are real placement data from the FPGA build, stored in `src/data/tiles.json`. The kernel page works out its schedule in `src/scripts/edf.ts`.

## Deployment

A push to `main` builds the site and publishes `dist/` to the `gh-pages` branch.
