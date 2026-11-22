import { HOME_META, HOME_URL, serializeJsonLd, venueStructuredData } from '@/lib/seo';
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
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', VENUE_NAME),
    meta('property', 'og:locale', HOME_META.locale),
    meta('property', 'og:title', HOME_META.title),
    meta('property', 'og:description', HOME_META.description),
    meta('property', 'og:url', HOME_URL),
    meta('property', 'og:image', HOME_META.image),
    meta('property', 'og:image:width', String(HOME_META.imageWidth)),
    meta('property', 'og:image:height', String(HOME_META.imageHeight)),
    meta('property', 'og:image:alt', HOME_META.imageAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
    meta('name', 'twitter:title', HOME_META.title),
    meta('name', 'twitter:description', HOME_META.description),
    meta('name', 'twitter:image', HOME_META.image),
    meta('name', 'twitter:image:alt', HOME_META.imageAlt),
    '<link rel="preload" href="/fonts/mexcellent-3d.woff" as="font" type="font/woff" crossorigin />',
    `<script type="application/ld+json">${serializeJsonLd(venueStructuredData())}</script>`,
  ].join('\n    ');
}
