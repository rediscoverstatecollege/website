// One-time importer: converts the WordPress (WXR) exports into Astro content files.
//
// Usage:
//   node scripts/import-wordpress.mjs <main-export.xml> [podcast-export.xml]
//
// Writes:
//   src/content/posts/<slug>.md        blog posts      -> /<slug>/
//   src/content/podcast/<slug>.md      podcast episodes -> /podcast_episode/<slug>/
//   src/data/products.json             shop products   -> /product/<slug>/
//   src/data/redirects.json            old slugs that changed, for the host's redirect file
//   import-reference/pages/<slug>.md   converted page content, used as reference when
//                                      hand-building the pages (not published)
//
// Image URLs are rewritten to site-relative /wp-content/uploads/... paths so the
// media library can be dropped into public/wp-content/uploads unchanged.

import fs from 'node:fs';
import path from 'node:path';
import { XMLParser } from 'fast-xml-parser';
import TurndownService from 'turndown';
import { gfm } from 'turndown-plugin-gfm';

const SITE = 'https://www.rediscoverstatecollege.com';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const files = process.argv.slice(2);
if (!files.length) {
  console.error('Usage: node scripts/import-wordpress.mjs <main-export.xml> [podcast-export.xml]');
  process.exit(1);
}

// ---------- parse ----------
const parser = new XMLParser({
  ignoreAttributes: false,
  cdataPropName: false,
  isArray: (name) => ['item', 'wp:postmeta', 'category'].includes(name),
  parseTagValue: false,
  processEntities: true,
  htmlEntities: true,
});

const items = [];
for (const f of files) {
  const doc = parser.parse(fs.readFileSync(f, 'utf8'));
  items.push(...(doc.rss.channel.item ?? []));
}

const meta = (item) => {
  const out = {};
  for (const m of item['wp:postmeta'] ?? []) out[m['wp:meta_key']] = m['wp:meta_value'];
  return out;
};
const text = (v) => (v == null ? '' : typeof v === 'object' ? (v['#text'] ?? '') : String(v));

const attachments = new Map();
for (const it of items) {
  if (it['wp:post_type'] === 'attachment') {
    attachments.set(String(it['wp:post_id']), localUrl(text(it['wp:attachment_url'])));
  }
}

// ---------- content conversion ----------
function localUrl(url) {
  if (!url) return url;
  return url
    .replace(/^https?:\/\/(www\.)?rediscoverstatecollege\.com(?=\/wp-content\/uploads\/)/i, '')
    .replace(/^https?:\/\/(www\.)?rediscoverstatecollege\.com\//i, '/');
}

function parseAttrs(s) {
  const attrs = {};
  for (const m of s.matchAll(/([\w-]+)="([^"]*)"/g)) attrs[m[1]] = m[2];
  return attrs;
}

// WordPress's wpautop, simplified: wrap loose text blocks in <p>.
function autop(html) {
  const blocks = html.split(/\n\s*\n/);
  return blocks
    .map((b) => {
      const t = b.trim();
      if (!t) return '';
      if (/^<(p|h[1-6]|ul|ol|li|div|blockquote|table|figure|iframe|hr|img|section|pre)\b/i.test(t)) return t;
      return `<p>${t.replace(/\n/g, '<br>')}</p>`;
    })
    .join('\n\n');
}

function decodeFusionCode(s) {
  try {
    const decoded = Buffer.from(s.trim(), 'base64').toString('utf8');
    // Only trust the decode if it looks like text.
    if (/^[\s\S]*<|^[\x09\x0a\x0d\x20-\x7e\u00a0-\uffff]*$/.test(decoded)) return decoded;
  } catch {}
  return s;
}

function convertShortcodes(src) {
  let s = src;

  // Leaf elements with their own inner content.
  s = s.replace(/\[fusion_imageframe([^\]]*)\]([\s\S]*?)\[\/fusion_imageframe\]/g, (_, a, inner) => {
    const attrs = parseAttrs(a);
    let url = inner.trim();
    if (!/^https?:|^\//.test(url)) {
      const id = (attrs.image_id || '').split('|')[0];
      url = attachments.get(id) || url;
    }
    const img = `<img src="${localUrl(url)}" alt="${attrs.alt || ''}">`;
    return attrs.link ? `\n\n<p><a href="${localUrl(attrs.link)}">${img}</a></p>\n\n` : `\n\n<p>${img}</p>\n\n`;
  });

  s = s.replace(/\[fusion_code[^\]]*\]([\s\S]*?)\[\/fusion_code\]/g, (_, inner) => `\n\n${decodeFusionCode(inner)}\n\n`);

  s = s.replace(/\[fusion_youtube([^\]]*)\]([\s\S]*?)\[\/fusion_youtube\]/g, (_, a) => {
    const { id = '' } = parseAttrs(a);
    const vid = id.replace(/.*(?:v=|youtu\.be\/)/, '').replace(/[&?].*/, '');
    return `\n\n<iframe src="https://www.youtube.com/embed/${vid}" title="YouTube video" allowfullscreen loading="lazy"></iframe>\n\n`;
  });

  s = s.replace(/\[fusion_button([^\]]*)\]([\s\S]*?)\[\/fusion_button\]/g, (_, a, inner) => {
    const attrs = parseAttrs(a);
    return `\n\n<p><a class="button" href="${localUrl(attrs.link || '#')}">${inner.trim()}</a></p>\n\n`;
  });

  s = s.replace(/\[fusion_title([^\]]*)\]([\s\S]*?)\[\/fusion_title\]/g, (_, a, inner) => {
    const level = Math.min(Math.max(parseInt(parseAttrs(a).size || '2', 10) || 2, 1), 6);
    const t = inner.replace(/<\/?(p|h[1-6])[^>]*>/g, '').trim();
    return `\n\n<h${level}>${t}</h${level}>\n\n`;
  });

  s = s.replace(/\[fusion_text[^\]]*\]([\s\S]*?)\[\/fusion_text\]/g, (_, inner) => `\n\n${autop(inner)}\n\n`);

  // Spacers and decorative elements.
  s = s.replace(/\[fusion_separator[^\]]*\](\[\/fusion_separator\])?/g, '');
  s = s.replace(/\[fusion_section_separator[^\]]*\](\[\/fusion_section_separator\])?/g, '');
  s = s.replace(/\[fusion_fontawesome[^\]]*\](\[\/fusion_fontawesome\])?/g, '');
  s = s.replace(/\[fusion_breadcrumbs[^\]]*\](\[\/fusion_breadcrumbs\])?/g, '');

  // Dynamic widgets: leave a visible marker so the hand-built page can replace them.
  s = s.replace(/\[(fusion_post_cards|fusion_blog|fusion_form|woocommerce_\w+)([^\]]*)\](?:[\s\S]*?\[\/\1\])?/g,
    (_, tag, a) => `\n\n<p>[[WIDGET ${tag} ${JSON.stringify(parseAttrs(a).form_post_id || parseAttrs(a).post_type || '')}]]</p>\n\n`);

  // Tabs, toggles, flip boxes, checklists: keep titles and inner content.
  s = s.replace(/\[(fusion_tab|fusion_toggle)([^\]]*)\]/g, (_, t, a) => `\n\n<h3>${parseAttrs(a).title || ''}</h3>\n\n`);
  s = s.replace(/\[fusion_flip_box([^\]]*)\]/g, (_, a) => {
    const at = parseAttrs(a);
    return `\n\n<h3>${at.title_front || ''}</h3>\n\n<p>${at.text_front || ''}</p>\n\n`;
  });

  // Everything else: drop the shortcode markers, keep the content.
  s = s.replace(/\[\/?fusion_[a-z_]+[^\]]*\]/g, '');
  return s;
}

const turndown = new TurndownService({ headingStyle: 'atx', bulletListMarker: '-', emDelimiter: '*' });
turndown.use(gfm);
turndown.keep(['iframe']);
turndown.addRule('button', {
  filter: (node) => node.nodeName === 'A' && /\bbutton\b/.test(node.getAttribute('class') || ''),
  replacement: (content, node) => `<a class="button" href="${node.getAttribute('href')}">${content}</a>`,
});

function toMarkdown(html) {
  const converted = convertShortcodes(html);
  return turndown
    .turndown(converted)
    .replace(/\(https?:\/\/(www\.)?rediscoverstatecollege\.com(\/[^)\s]*)\)/g, (_, w, p) => `(${localUrl(SITE + p)})`)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// ---------- writers ----------
const yaml = (v) => JSON.stringify(v ?? '');
function frontmatter(obj) {
  const lines = ['---'];
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === '') continue;
    if (Array.isArray(v)) {
      if (!v.length) continue;
      lines.push(`${k}:`);
      for (const x of v) lines.push(`  - ${yaml(x)}`);
    } else if (typeof v === 'number' || typeof v === 'boolean') {
      lines.push(`${k}: ${v}`);
    } else {
      lines.push(`${k}: ${yaml(v)}`);
    }
  }
  lines.push('---', '');
  return lines.join('\n');
}

function reset(dir) {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
}

const postsDir = path.join(root, 'src/content/posts');
const podcastDir = path.join(root, 'src/content/podcast');
const pagesRefDir = path.join(root, 'import-reference/pages');
const dataDir = path.join(root, 'src/data');
reset(postsDir);
reset(podcastDir);
reset(pagesRefDir);
fs.mkdirSync(dataDir, { recursive: true });

const terms = (it, domain) =>
  (it.category ?? []).filter((c) => c['@_domain'] === domain).map((c) => text(c));
const dateOf = (it) => text(it['wp:post_date']).replace(' ', 'T');
const published = (it) => it['wp:status'] === 'publish';

const redirects = [];
const counts = {};
const products = [];
const variationsByParent = new Map();

for (const it of items) {
  if (it['wp:post_type'] === 'product_variation') {
    const parent = String(it['wp:post_parent']);
    if (!variationsByParent.has(parent)) variationsByParent.set(parent, []);
    variationsByParent.get(parent).push(it);
  }
}

for (const it of items) {
  const type = it['wp:post_type'];
  if (!published(it)) continue;
  const m = meta(it);
  const slug = decodeURIComponent(text(it['wp:post_name']));
  const title = text(it.title);
  const content = text(it['content:encoded']);
  const thumb = attachments.get(String(m._thumbnail_id || ''));
  const description = m._yoast_wpseo_metadesc || text(it['excerpt:encoded']) || undefined;
  if (['post', 'page', 'podcast_episode', 'product'].includes(type) && m._wp_old_slug && m._wp_old_slug !== slug) {
    const prefix = type === 'podcast_episode' ? '/podcast_episode' : type === 'product' ? '/product' : '';
    redirects.push({ from: `${prefix}/${m._wp_old_slug}/`, to: `${prefix}/${slug}/` });
  }

  if (type === 'post') {
    const body = toMarkdown(content);
    fs.writeFileSync(
      path.join(postsDir, `${slug}.md`),
      frontmatter({
        title,
        date: dateOf(it),
        author: text(it['dc:creator']),
        description,
        image: thumb,
        categories: terms(it, 'category'),
        tags: terms(it, 'post_tag'),
        wordpressId: Number(it['wp:post_id']),
      }) + body + '\n',
    );
  } else if (type === 'podcast_episode') {
    const transcript = m.podcast_transcript ? toMarkdown(m.podcast_transcript) : '';
    const buzz = String(m.podcast_code || '').match(/buzzsprout\.com\/(\d+)\/(?:episodes\/)?(\d+)/);
    fs.writeFileSync(
      path.join(podcastDir, `${slug}.md`),
      frontmatter({
        title,
        date: dateOf(it),
        episode: m.season_and_episode_number,
        blurb: m.podcast_blurb ? toMarkdown(m.podcast_blurb) : undefined,
        summary: m.podcast_description ? toMarkdown(m.podcast_description) : undefined,
        image: thumb,
        buzzsproutShow: buzz?.[1],
        buzzsproutEpisode: buzz?.[2],
        description,
        wordpressId: Number(it['wp:post_id']),
      }) + (transcript ? `## Transcript\n\n${transcript}\n` : ''),
    );
  } else if (type === 'product') {
    const vars = (variationsByParent.get(String(it['wp:post_id'])) ?? [])
      .filter((v) => v['wp:status'] === 'publish')
      .map((v) => {
        const vm = meta(v);
        const attrs = Object.fromEntries(
          Object.entries(vm)
            .filter(([k]) => k.startsWith('attribute_'))
            .map(([k, val]) => [k.replace(/^attribute_(pa_)?/, ''), val]),
        );
        return { attributes: attrs, price: Number(vm._price || vm._regular_price || 0), image: attachments.get(String(vm._thumbnail_id || '')) };
      });
    const gallery = String(m._product_image_gallery || '')
      .split(',')
      .filter(Boolean)
      .map((id) => attachments.get(id))
      .filter(Boolean);
    products.push({
      slug,
      title,
      price: Number(m._price || m._regular_price || 0),
      regularPrice: Number(m._regular_price || 0) || undefined,
      salePrice: Number(m._sale_price || 0) || undefined,
      categories: terms(it, 'product_cat'),
      tags: terms(it, 'product_tag'),
      image: thumb,
      gallery,
      shortDescription: toMarkdown(text(it['excerpt:encoded'])),
      description: toMarkdown(content),
      stockStatus: m._stock_status,
      variations: vars,
      menuOrder: Number(it['wp:menu_order'] || 0),
      wordpressId: Number(it['wp:post_id']),
    });
  } else if (type === 'page') {
    const link = text(it.link).replace(/^https?:\/\/[^/]+/, '');
    fs.writeFileSync(
      path.join(pagesRefDir, `${(link.replace(/^\/|\/$/g, '') || 'home').replace(/\//g, '__')}.md`),
      frontmatter({ title, url: link, description, image: thumb }) + toMarkdown(content) + '\n',
    );
  } else {
    continue;
  }
  counts[type] = (counts[type] || 0) + 1;
}

products.sort((a, b) => a.menuOrder - b.menuOrder || a.title.localeCompare(b.title));
fs.writeFileSync(path.join(dataDir, 'products.json'), JSON.stringify(products, null, 2) + '\n');
// Cloned posts carry their source's old slug, so a slug that several posts claim is noise.
const fromCounts = redirects.reduce((acc, r) => ((acc[r.from] = (acc[r.from] || 0) + 1), acc), {});
const usefulRedirects = redirects.filter((r) => fromCounts[r.from] === 1);
fs.writeFileSync(path.join(dataDir, 'redirects.json'), JSON.stringify(usefulRedirects, null, 2) + '\n');
console.log('Imported:', counts, `redirects: ${usefulRedirects.length}`);
