// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.rediscoverstatecollege.com',
  // WordPress URLs all end in a slash; keep them identical.
  trailingSlash: 'always',
  build: { format: 'directory' },
  integrations: [sitemap()],
});
