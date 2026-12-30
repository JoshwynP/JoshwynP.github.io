import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://joshwynp.github.io',
  integrations: [mdx(), sitemap()],
  devToolbar: { enabled: false },
  // GitHub Pages skips folders that start with an underscore.
  build: { assets: 'assets' },
});
