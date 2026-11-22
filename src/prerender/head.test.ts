import { HOME_META, HOME_URL } from '@/lib/seo';
import { buildHomeHead, escapeHtml } from './head';

function parseHead(html: string): Document {
  return new DOMParser().parseFromString(`<head>${html}</head>`, 'text/html');
}

test('escapes text for HTML attributes', () => {
  expect(escapeHtml('Board & "Pool" <Lounge>')).toBe('Board &amp; &quot;Pool&quot; &lt;Lounge&gt;');
});

test('carries the title, description and canonical URL', () => {
  const doc = parseHead(buildHomeHead());
  expect(doc.title).toBe(HOME_META.title);
  expect(doc.querySelector('meta[name="description"]')?.getAttribute('content')).toBe(
    HOME_META.description,
  );
  expect(doc.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(HOME_URL);
});

test('describes the page for link previews', () => {
  const doc = parseHead(buildHomeHead());
  const og = (property: string) =>
    doc.querySelector(`meta[property="${property}"]`)?.getAttribute('content');
  expect(og('og:url')).toBe(HOME_URL);
  expect(og('og:image')).toBe(HOME_META.image);
  expect(og('og:image:alt')).toBe(HOME_META.imageAlt);
  expect(doc.querySelector('meta[name="twitter:card"]')?.getAttribute('content')).toBe(
    'summary_large_image',
  );
});

test('embeds structured data that parses as JSON-LD', () => {
  const script = parseHead(buildHomeHead()).querySelector('script[type="application/ld+json"]');
  const data = JSON.parse(script?.textContent ?? '') as Record<string, unknown>;
  expect(data['@context']).toBe('https://schema.org');
});

test('preloads the marquee font the hero headline is set in', () => {
  const preload = parseHead(buildHomeHead()).querySelector('link[rel="preload"][as="font"]');
  expect(preload?.getAttribute('href')).toBe('/fonts/mexcellent-3d.woff');
  expect(preload?.hasAttribute('crossorigin')).toBe(true);
});
