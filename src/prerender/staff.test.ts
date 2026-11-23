import { STAFF_META } from '@/lib/seo';
import { renderStaffPage } from './staff';

const SHELL = `<!doctype html><html><head><!--shell-head:start--><title>Shell</title><!--shell-head:end--></head><body><div id="root"></div></body></html>`;

test('the staff page is the shell with the staff head and nothing prerendered', () => {
  const doc = new DOMParser().parseFromString(renderStaffPage(SHELL), 'text/html');
  expect(doc.title).toBe(STAFF_META.title);
  expect(doc.querySelector('meta[property="og:image"]')?.getAttribute('content')).toBe(
    STAFF_META.image,
  );
  // An empty #root, so the app starts with createRoot rather than hydrating.
  expect(doc.getElementById('root')?.childNodes).toHaveLength(0);
});
