import {
  HOME_META,
  HOME_URL,
  SHARE_IMAGE_SIZE,
  STAFF_META,
  serializeJsonLd,
  venueStructuredData,
} from '@/lib/seo';
import { VENUE_NAME } from '@/lib/venue';

/** Escapes text for use inside HTML text or a double-quoted attribute. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function meta(attribute: 'name' | 'property', key: string, content: string): string {
  return `<meta ${attribute}="${key}" content="${escapeHtml(content)}" />`;
}

interface SocialCard {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
}

/** Open Graph and Twitter tags: what a shared link previews as. */
function socialCardTags(card: SocialCard): string[] {
  return [
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', VENUE_NAME),
    meta('property', 'og:title', card.title),
    meta('property', 'og:description', card.description),
    meta('property', 'og:image', card.image),
    meta('property', 'og:image:width', String(SHARE_IMAGE_SIZE.width)),
    meta('property', 'og:image:height', String(SHARE_IMAGE_SIZE.height)),
    meta('property', 'og:image:alt', card.imageAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', card.title),
    meta('name', 'twitter:description', card.description),
    meta('name', 'twitter:image', card.image),
    meta('name', 'twitter:image:alt', card.imageAlt),
  ];
}

/**
 * Head tags for /home: title and description, canonical URL, social cards,
 * the venue's structured data, and a preload for the marquee font that sets
 * the hero headline.
 */
export function buildHomeHead(): string {
  return [
    `<title>${escapeHtml(HOME_META.title)}</title>`,
    meta('name', 'description', HOME_META.description),
    meta('name', 'robots', 'index, follow, max-image-preview:large'),
    `<link rel="canonical" href="${escapeHtml(HOME_URL)}" />`,
    meta('property', 'og:locale', HOME_META.locale),
    meta('property', 'og:url', HOME_URL),
    ...socialCardTags(HOME_META),
    '<link rel="preload" href="/fonts/mexcellent-3d.woff" as="font" type="font/woff" crossorigin />',
    `<script type="application/ld+json">${serializeJsonLd(venueStructuredData())}</script>`,
  ].join('\n    ');
}

/**
 * Head tags for the staff panel's pages: their own title and link preview,
 * kept out of search results, and installable as an app. Only these pages
 * link the web app manifest; each Hosting site answers /manifest.webmanifest
 * with its own copy (firebase.json), which differ only in where the app
 * opens. No canonical URL, since one shell serves every staff route.
 */
export function buildStaffHead(): string {
  return [
    `<title>${escapeHtml(STAFF_META.title)}</title>`,
    meta('name', 'description', STAFF_META.description),
    meta('name', 'robots', 'noindex'),
    ...socialCardTags(STAFF_META),
    '<link rel="manifest" href="/manifest.webmanifest" />',
    meta('name', 'mobile-web-app-capable', 'yes'),
    meta('name', 'apple-mobile-web-app-capable', 'yes'),
    meta('name', 'apple-mobile-web-app-status-bar-style', 'default'),
    meta('name', 'apple-mobile-web-app-title', 'Social Cue'),
  ].join('\n    ');
}
