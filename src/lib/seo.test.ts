import indexHtml from '/index.html?raw';
import { HOME_META, HOME_URL, STAFF_META, serializeJsonLd, venueStructuredData } from './seo';

/** The images `pnpm share-cards` has rendered, as root-relative paths. */
const RENDERED_SHARE_IMAGES = Object.keys(import.meta.glob('/public/share/*.jpg'));

type Node = Record<string, unknown>;

function graphNode(type: string): Node {
  const graph = venueStructuredData()['@graph'] as Node[];
  const node = graph.find((entry) => entry['@type'] === type);
  if (!node) throw new Error(`no ${type} in graph`);
  return node;
}

test('describes the venue as a local entertainment business', () => {
  const venue = graphNode('EntertainmentBusiness');
  expect(venue.name).toBe('The Social Cue');
  expect(venue.url).toBe(HOME_URL);
  expect(venue.telephone).toBe('+918891212177');
  expect(venue.sameAs).toEqual(['https://www.instagram.com/thesocialcue_clt/']);
  expect(venue.address).toMatchObject({
    '@type': 'PostalAddress',
    addressLocality: 'Kozhikode',
    addressCountry: 'IN',
  });
});

test('publishes opening hours that run past midnight', () => {
  expect(graphNode('EntertainmentBusiness').openingHoursSpecification).toEqual([
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Sunday'],
      opens: '14:00',
      closes: '01:00',
    },
    {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
      opens: '17:00',
      closes: '01:00',
    },
  ]);
});

test('ties the home page and website to the venue', () => {
  const venueId = graphNode('EntertainmentBusiness')['@id'];
  expect(graphNode('WebPage').about).toEqual({ '@id': venueId });
  expect(graphNode('WebSite').publisher).toEqual({ '@id': venueId });
  expect(graphNode('WebPage').description).toBe(HOME_META.description);
});

test('keeps the meta description within what search results show', () => {
  expect(HOME_META.title.length).toBeLessThanOrEqual(60);
  expect(HOME_META.description.length).toBeLessThanOrEqual(160);
});

test('serialized JSON-LD cannot close its script tag', () => {
  const json = serializeJsonLd({ name: '</script><script>alert(1)</script>' });
  expect(json).not.toContain('</script>');
  expect(JSON.parse(json)).toEqual({ name: '</script><script>alert(1)</script>' });
});

test('every link-preview image the site names has been rendered', () => {
  for (const image of [HOME_META.image, STAFF_META.image]) {
    expect(RENDERED_SHARE_IMAGES).toContain(`/public${new URL(image).pathname}`);
  }
});

test('the plain page shell previews with the same card as /home', () => {
  expect(indexHtml).toContain(`<meta property="og:image" content="${HOME_META.image}" />`);
});
