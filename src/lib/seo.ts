import {
  VENUE_INSTAGRAM_URL,
  VENUE_MAPS_URL,
  VENUE_NAME,
  VENUE_PHONE_E164,
  VENUE_POSTAL_ADDRESS,
  VENUE_SCHEDULE,
} from './venue';

/**
 * Where the public site is served: the custom domain on the `website`
 * Hosting site. Absolute URLs (canonical, Open Graph, structured data) are
 * built from this, so every copy of the page — including /home on the staff
 * site — names socialcue.in as the original. Change it together with
 * public/robots.txt, public/sitemap.xml and the og:image fallback in
 * index.html.
 */
export const SITE_ORIGIN = 'https://socialcue.in';
export const HOME_PATH = '/home';
/** The public games shelf, on its own page since the home page redesign. */
export const SHELF_PATH = '/shelf';
export const HOME_URL = `${SITE_ORIGIN}${HOME_PATH}`;

/**
 * Link-preview images are drawn in src/share-cards and rendered into
 * public/share by `pnpm share-cards`; every one is 1200 × 630.
 */
export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 } as const;

export const HOME_META = {
  title: 'The Social Cue — Board Games & Pool Lounge in Calicut',
  description:
    'Board games, pool tables and a private projector lounge near Calicut Beach. Check which tables are free right now and find us in Kuttichira, Kozhikode.',
  image: `${SITE_ORIGIN}/share/website.jpg`,
  imageAlt:
    'The Social Cue logo and "Good games. Great company." beside a photo of friends mid-game, pool tables behind them',
  locale: 'en_IN',
} as const;

/**
 * Where the staff panel is served: its own Hosting site, which also sends
 * the staff pages' link-preview image.
 */
export const STAFF_ORIGIN = 'https://socialcueadminpanel.web.app';

/** The staff panel's link preview; its pages stay out of search results. */
export const STAFF_META = {
  title: 'The Social Cue — Staff panel',
  description:
    'The floor, sessions, billing and stock for the Social Cue team. Sign in with your staff Google account.',
  image: `${STAFF_ORIGIN}/share/staff.jpg`,
  imageAlt: 'The Social Cue staff panel, with a drawing of the floor and which tables are in use',
} as const;

const AMENITIES = ['Board games', 'Pool tables', 'Carrom', 'Private projector lounge'];

type JsonLd = Record<string, unknown>;

/**
 * schema.org graph for the venue: the business itself (what local search
 * cards are built from), the website and the home page that describes it.
 */
export function venueStructuredData(): JsonLd {
  const businessId = `${HOME_URL}#venue`;
  const websiteId = `${SITE_ORIGIN}/#website`;

  const business: JsonLd = {
    '@type': 'EntertainmentBusiness',
    '@id': businessId,
    name: VENUE_NAME,
    description:
      'Recreational lounge near Calicut Beach with board games, pool tables, carrom and a private projector lounge for movie nights, console sessions and parties.',
    url: HOME_URL,
    image: [HOME_META.image],
    logo: `${SITE_ORIGIN}/icon-512.png`,
    telephone: VENUE_PHONE_E164,
    address: { '@type': 'PostalAddress', ...VENUE_POSTAL_ADDRESS },
    hasMap: VENUE_MAPS_URL,
    sameAs: [VENUE_INSTAGRAM_URL],
    openingHoursSpecification: VENUE_SCHEDULE.map((rule) => ({
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: [...rule.days],
      opens: rule.opens,
      closes: rule.closes,
    })),
    amenityFeature: AMENITIES.map((name) => ({
      '@type': 'LocationFeatureSpecification',
      name,
      value: true,
    })),
  };

  const website: JsonLd = {
    '@type': 'WebSite',
    '@id': websiteId,
    url: HOME_URL,
    name: VENUE_NAME,
    inLanguage: 'en-IN',
    publisher: { '@id': businessId },
  };

  const homePage: JsonLd = {
    '@type': 'WebPage',
    '@id': HOME_URL,
    url: HOME_URL,
    name: HOME_META.title,
    description: HOME_META.description,
    inLanguage: 'en-IN',
    isPartOf: { '@id': websiteId },
    about: { '@id': businessId },
    primaryImageOfPage: { '@type': 'ImageObject', url: HOME_META.image },
  };

  return { '@context': 'https://schema.org', '@graph': [business, website, homePage] };
}

/** JSON for a <script type="application/ld+json"> body; "<" is escaped so no value can close the tag. */
export function serializeJsonLd(data: JsonLd): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
