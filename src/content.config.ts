import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { surfaceIds } from './data/surfaces';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // The name as it is painted on the court, one entry per line. Keep each line short.
      painted: z.array(z.string()),
      // One line used on cards, in link previews and under the title.
      summary: z.string(),
      // Court colour, from src/data/surfaces.ts.
      surface: z.enum(surfaceIds),
      // Newest first. Lower numbers come first in lists.
      order: z.number(),
      // Text for the home page. Projects with this get a stop in the opening scroll.
      home: z.string().optional(),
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
