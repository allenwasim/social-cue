import { act } from '@testing-library/react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router';
import { HomeView } from '@/components/marketing';
import { renderHomeBody, renderHomePage } from './home';

const SHELL = `<!doctype html><html><head><!--shell-head:start--><title>Shell</title><!--shell-head:end--></head><body><div id="root"></div></body></html>`;

let root: Root | null = null;

beforeEach(() => {
  // jsdom has no media playback; the ambience clips call play() once hydrated.
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  document.body.innerHTML = '';
  vi.restoreAllMocks();
});

function bodyDocument(): Document {
  return new DOMParser().parseFromString(renderHomeBody(), 'text/html');
}

test('the prerendered page has a single h1 naming what and where', () => {
  const headings = bodyDocument().querySelectorAll('h1');
  expect(headings).toHaveLength(1);
  expect(headings[0]?.textContent).toMatch(/Board games, pool & a private lounge in Calicut/);
});

test('every in-page link points at a section that exists', () => {
  const doc = bodyDocument();
  const targets = [...doc.querySelectorAll('a[href^="#"]')].map((a) =>
    a.getAttribute('href')!.slice(1),
  );
  expect(targets.length).toBeGreaterThan(0);
  for (const id of new Set(targets)) {
    expect(doc.getElementById(id), `#${id}`).not.toBeNull();
  }
});

test('events are left out at build time; they load in the browser', () => {
  const doc = bodyDocument();
  expect(doc.getElementById('events')).toBeNull();
  expect(doc.querySelector('a[href="#events"]')).toBeNull();
});

test('the full document carries the home head and the rendered body', () => {
  const html = renderHomePage(SHELL);
  expect(html).toContain('<link rel="canonical" href="https://socialcue.in/home" />');
  expect(html).not.toContain('<title>Shell</title>');
  expect(html).toContain('id="hero-title"');
});

test('the browser adopts the prerendered markup without a hydration mismatch', () => {
  const container = document.createElement('div');
  container.innerHTML = renderHomeBody();
  document.body.appendChild(container);
  // Browsers set a parsed <video muted>'s muted property from the attribute;
  // jsdom does not, which would read as a mismatch React never sees for real.
  for (const video of container.querySelectorAll('video')) {
    video.muted = video.hasAttribute('muted');
  }

  const onRecoverableError = vi.fn();
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  act(() => {
    root = hydrateRoot(
      container,
      <MemoryRouter initialEntries={['/home']}>
        <HomeView status={null} loading error={null} now={null} />
      </MemoryRouter>,
      { onRecoverableError },
    );
  });

  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(consoleError).not.toHaveBeenCalled();
  expect(container.querySelector('#hero-title')).not.toBeNull();
});
