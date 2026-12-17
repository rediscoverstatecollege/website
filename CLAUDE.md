# Rediscover State College website

The public site for Rediscover State College (ReSC), rediscoverstatecollege.com. It was moved off
WordPress (Avada theme, WooCommerce) in December 2026 and is now a static Astro site. Brad and Laura
maintain it by asking Claude Code for changes; neither is a developer, so explain changes in plain
language and keep the structure simple.

## How the site is organized

- `src/content/posts/` — blog posts, one Markdown file each. The file name is the URL: `foo.md` → `/foo/`.
- `src/content/podcast/` — podcast episodes → `/podcast_episode/<file>/`. Audio is on Buzzsprout
  (show 2113542); set `buzzsproutEpisode` to the episode number from Buzzsprout's embed code.
- `src/content/pages/` — simple pages (Learn More, Contact, Concierge…). Path = URL.
  Front matter can add a newsletter or concierge form, recent posts, or shop categories underneath.
- `src/pages/` — pages with custom layouts: home (`index.astro`), blog, podcast, shop, events.
- `src/data/products.json` — merch catalog.
- `src/site.ts` — menu, contact email, Mailchimp list, Google Tag Manager ID.
- `src/styles/global.css` — brand colors and fonts.
- `public/wp-content/uploads/` — images, kept at their WordPress paths so old links keep working.
- `public/_redirects` — redirects for old WordPress addresses.

## Rules

- Never change an existing page's URL without adding a redirect in `public/_redirects`.
- Keep the brand colors in `global.css` (maroon #660a24, teal #98d9d9, cream #ede6d1, orange #ff914d).
- New blog posts: copy the front matter of a recent post; put images in
  `public/wp-content/uploads/<year>/<month>/`.
- Newsletter forms post to Mailchimp (audience c1459d1961). Don't swap the list without asking.
- Never commit WordPress exports or anything with customer data.
- Run `npm run build` before pushing; it must finish without errors.

## Open items from the migration

- Shop: product pages still send buyers to the WordPress store (`LEGACY_STORE` in `src/site.ts`).
  Payments were Stripe and fulfillment is Printful; the replacement (e.g. Shopify + Printful) is undecided.
- Images: copy the media library zip into `public/wp-content/uploads/`, keeping only the sizes used,
  then delete the temporary uploads fallback at the bottom of `public/_redirects` before switching the domain.
- Fonts: the WordPress site used New Spirit and Brandon Grotesque (licensed); Fraunces and Figtree stand in.
- Instagram feed on the home page was a plugin; currently a "Follow on Instagram" button.
- The concierge form uses Netlify Forms; set the notification email in Netlify.

## Commands

- `npm install` once, then `npm run dev` to preview at http://localhost:4321
- `npm run build` to check everything builds
- `npm run import:wordpress <export.xml> [podcast-export.xml]` re-runs the one-time WordPress import
  (overwrites posts, podcast and products; only use it before hand edits begin)
