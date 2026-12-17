// Site-wide settings used by the layout and components.

export const SITE_NAME = 'Rediscover State College';
export const CONTACT_EMAIL = 'hello@rediscoverstatecollege.com';
export const GTM_ID = 'GTM-KNWN8T4N';
export const INSTAGRAM_URL = 'https://www.instagram.com/rediscoverstatecollege/';
export const RDA_URL = 'https://rdastatecollege.org/';

// Mailchimp audience the newsletter forms subscribe to (same list as the WordPress site).
export const MAILCHIMP = {
  action: 'https://rediscoverstatecollege.us5.list-manage.com/subscribe/post',
  u: 'da3a571685a6538b2d7816a22',
  id: 'c1459d1961',
};

// Until the new shop is decided, product "Buy" buttons send people to the WordPress store.
export const LEGACY_STORE = 'https://www.rediscoverstatecollege.com';

export const NAV = [
  { label: 'Home', href: '/' },
  {
    label: 'Learn More',
    href: '/learn-more/',
    children: [
      { label: 'Invitation', href: '/learn-more/invitation/' },
      { label: 'Concierge Service', href: '/concierge-service/' },
    ],
  },
  { label: 'Blog', href: '/blog/' },
  {
    label: 'Shop',
    href: '/shop/',
    children: [
      { label: 'Adult Clothing', href: '/shop/adult-clothing/' },
      { label: 'Kids Clothing', href: '/shop/kids-clothing/' },
      { label: 'Accessories', href: '/shop/accessories/' },
    ],
  },
  { label: 'Podcast', href: '/podcast/' },
  { label: 'Contact', href: '/contact/' },
];

export const SHOP_CATEGORIES = [
  { slug: 'adult-clothing', label: 'Adult Clothing', image: '/wp-content/uploads/2023/03/adult-placeholder-0323.jpg' },
  { slug: 'kids-clothing', label: 'Kids Clothing', image: '/wp-content/uploads/2023/03/kids-placeholder-0323.jpg' },
  { slug: 'accessories', label: 'Accessories', image: '/wp-content/uploads/2023/03/accessories-placeholder-0323.jpg' },
];

export const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
