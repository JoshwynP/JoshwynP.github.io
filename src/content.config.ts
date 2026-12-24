import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';
import { layerIds } from './data/layers';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // One line used on cards, in link previews and under the title.
      summary: z.string(),
      layer: z.enum(layerIds),
      // Lower numbers come first in lists.
      order: z.number(),
      featured: z.boolean().default(false),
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
