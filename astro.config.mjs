import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  devToolbar: { enabled: false },
  site: 'https://joshwynp.github.io',
  integrations: [mdx(), sitemap()],
  // GitHub Pages skips folders that start with an underscore.
  build: { assets: 'assets' },
});
