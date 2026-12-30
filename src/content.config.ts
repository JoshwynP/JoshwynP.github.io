import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const projects = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/projects' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      // True for work from a co-op. Its label and panel come from src/data/experience.ts.
      job: z.boolean().default(false),
      // One line used in link previews and under the title.
      summary: z.string(),
      // Oldest first. The labels beside the chip have their own order, in src/data/entries.ts.
      order: z.number(),
      // The text at the top of the panel.
      story: z.string().optional(),
      when: z.string(),
      role: z.string(),
      team: z.string().optional(),
      tools: z.array(z.string()),
      // Up to four measured results, shown in the panel and at the top of the page.
      facts: z.array(z.object({ value: z.string(), label: z.string() })).max(4).optional(),
      cover: image().optional(),
      coverAlt: z.string().default(''),
      link: z.object({ label: z.string(), href: z.string() }).optional(),
    }),
});

export const collections = { projects };
