import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // True for work from a co-op. Its stop on the mountain comes from src/data/experience.ts.
      job: z.boolean().default(false),
      // One line used on cards, in link previews and under the title.
      summary: z.string(),
      // Oldest first. The mountain and the lists run the other way.
      order: z.number(),
      // Name on the run profile, and the text for its stop.
      short: z.string().optional(),
      story: z.string().optional(),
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
