import { getCollection, type CollectionEntry } from 'astro:content';
import products from '../data/products.json';
import { slugify } from '../site';

export type Post = CollectionEntry<'posts'>;
export type Episode = CollectionEntry<'podcast'>;
export type Product = (typeof products)[number];

export const postUrl = (p: Post) => `/${p.id}/`;
export const episodeUrl = (e: Episode) => `/podcast_episode/${e.id}/`;
export const productUrl = (p: Product) => `/product/${p.slug}/`;
export const categoryUrl = (name: string) => `/category/${slugify(name)}/`;
export const tagUrl = (name: string) => `/tag/${slugify(name)}/`;

export async function getPosts() {
  return (await getCollection('posts')).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());
}

export async function getEpisodes() {
  // Episodes are labelled like "S1 E3"; fall back to date order.
  const key = (e: Episode) => {
    const m = (e.data.episode || '').match(/(\d+)\D+(\d+)/);
    return m ? Number(m[1]) * 100 + Number(m[2]) : 0;
  };
  return (await getCollection('podcast')).sort((a, b) => key(a) - key(b) || a.data.date.valueOf() - b.data.date.valueOf());
}

export const formatDate = (d: Date) =>
  d.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'America/New_York' });

// Which WooCommerce categories belong on each shop sub-page.
const SHOP_GROUPS: Record<string, string[]> = {
  'adult-clothing': ['Adult', 'New Adult', 'Hoodies'],
  'kids-clothing': ['Kids'],
  accessories: ['Accessories', 'New Accessories'],
};

export function getProducts(group?: string) {
  if (!group) return products;
  const cats = SHOP_GROUPS[group] ?? [];
  return products.filter((p) => p.categories.some((c) => cats.includes(c)));
}

export const money = (n: number) => `$${n.toFixed(2)}`;

export const PER_PAGE = 12;
