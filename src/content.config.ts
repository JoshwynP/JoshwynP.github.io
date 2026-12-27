import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { surfaceIds } from './data/surfaces';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // True for work from a co-op. Its colour, painted name and story come from src/data/experience.ts.
      job: z.boolean().default(false),
      // The name as it is painted on the court, one entry per line. Keep each line short.
      painted: z.array(z.string()).default([]),
      // One line used on cards, in link previews and under the title.
      summary: z.string(),
      // Court colour, from src/data/surfaces.ts.
      surface: z.enum(surfaceIds).default('sky'),
      // Place in the story, oldest first. Lists run the other way.
      order: z.number(),
      // Name and year on the timeline, the text for its stop, and what to try in the scene.
      short: z.string().optional(),
      year: z.string().optional(),
      story: z.string().optional(),
      hint: z.string().optional(),
      when: z.string(),
      role: z.string(),
      team: z.string().optional(),
      tools: z.array(z.string()),
      cover: image().optional(),
      coverAlt: z.string().default(''),
      link: z.object({ label: z.string(), href: z.string() }).optional(),
    }),
});

export const collections = { projects };
