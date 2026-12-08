// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import mdx from '@astrojs/mdx';
import { readdirSync, readFileSync } from 'node:fs';
import { remarkReadingTime } from './src/lib/remark-reading-time.mjs';

// Astro config runs before content collections load, so read frontmatter directly.
// Maps URL path -> real date (updatedDate, else publishDate); drafts skipped.
const SECTIONS = ['guides', 'how-to', 'reviews', 'blog'];
const field = (fm, key) => fm.match(new RegExp(`^${key}:\\s*["']?([^"'\\s]+)`, 'm'))?.[1];
const lastmods = {};
for (const section of SECTIONS) {
  const dir = `./src/content/${section}`;
  for (const file of readdirSync(dir).filter((f) => /\.mdx?$/.test(f))) {
    const fm = readFileSync(`${dir}/${file}`, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1] ?? '';
    if (field(fm, 'draft') === 'true') continue;
    const date = String(field(fm, 'updatedDate') ?? field(fm, 'publishDate') ?? '').slice(0, 10);
    if (!date) continue;
    const category = field(fm, 'category');
    // The article itself, plus the newest date for its section, category and the homepage.
    lastmods[`/${section}/${file.replace(/\.mdx?$/, '')}/`] = date;
    for (const key of [`/${section}/`, `/${category}/`, '/']) {
      if (!(lastmods[key] >= date)) lastmods[key] = date;
    }
  }
}

export default defineConfig({
  site: 'https://www.moshakha.com',
  // GitHub Pages serves the directory-format build by 301-redirecting the
  // no-slash form to the slash form — 'always' keeps every internal URL,
  // the canonical tag, and the sitemap agreeing with the URL that actually
  // returns 200, instead of pointing at one that redirects away from itself.
  trailingSlash: 'always',
  output: 'static',
  integrations: [
    mdx(),
    sitemap({
      filter: (page) =>
        // Legacy OraeSkin skincare posts are excluded from the new sitemap.
        !page.includes('/skincare/') &&
        // Soft-redirect stubs point their own canonical at a different URL —
        // listing them in the sitemap as well as their own canonical target
        // sends a conflicting signal about which URL to index.
        !page.includes('/blog/can-you-use-fabric-softener-on-microfiber') &&
        // Old Shopify-era URLs kept only as redirects.
        !page.includes('/blogs/news/'),
      // Ensure exactly one trailing slash so sitemap URLs match the
      // <link rel="canonical"> tag emitted by Seo.astro.
      serialize: (item) => {
        item.url = item.url.replace(/\/*$/, '/');
        const date = lastmods[new URL(item.url).pathname];
        if (date) item.lastmod = date;
        return item;
      },
    }),
  ],
  build: {
    // Emit /guides/foo/index.html so URLs stay extensionless and match the old site.
    format: 'directory',
    // Always inline CSS into each page. GitHub Pages lets browsers cache HTML
    // for 10 minutes and every deploy deletes the previous hashed /_astro/*.css,
    // so a cached page pointing at the old file rendered unstyled right after a
    // deploy. Inlined CSS can't go missing (and saves a render-blocking request).
    inlineStylesheets: 'always',
  },
  image: {
    responsiveStyles: true,
  },
  markdown: {
    remarkPlugins: [remarkReadingTime],
    shikiConfig: { theme: 'github-light', wrap: true },
  },
});
