import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const posts = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/posts' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    author: z.string().optional(),
    description: z.string().optional(),
    image: z.string().optional(),
    categories: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    wordpressId: z.number().optional(),
  }),
});

const podcast = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/podcast' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    episode: z.string().optional(),
    blurb: z.string().optional(),
    summary: z.string().optional(),
    image: z.string().optional(),
    buzzsproutShow: z.string().optional(),
    buzzsproutEpisode: z.string().optional(),
    description: z.string().optional(),
    wordpressId: z.number().optional(),
  }),
});

// Simple content pages. The file path is the URL (learn-more/invitation.md -> /learn-more/invitation/).
const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    image: z.string().optional(),
    // Optional blocks shown after the page body.
    form: z.enum(['newsletter', 'concierge']).optional(),
    formHeading: z.string().optional(),
    formIntro: z.string().optional(),
    showRecentPosts: z.boolean().default(false),
    showShopCategories: z.boolean().default(false),
  }),
});

export const collections = { posts, podcast, pages };
