/**
 * Pages must never be served from a stale browser cache: a cached page keeps
 * the previous release (and its cached scripts) running after a deploy.
 * Hashed scripts and styles, which change name every release, may be kept.
 */

interface HeaderRule {
  source?: string;
  regex?: string;
  headers: { key: string; value: string }[];
}

interface FirebaseConfig {
  hosting: { target: string; headers: HeaderRule[] }[];
}

const firebaseConfig = import.meta.glob<FirebaseConfig>('/firebase.json', {
  import: 'default',
  eager: true,
})['/firebase.json'];

function noCachePattern(target: string): RegExp {
  const rule = firebaseConfig?.hosting
    .find((site) => site.target === target)
    ?.headers.find(
      (header) =>
        header.regex !== undefined &&
        header.headers.some((h) => h.key === 'Cache-Control' && h.value.startsWith('no-cache')),
    );
  if (!rule?.regex) throw new Error(`${target} has no no-cache rule for pages`);
  return new RegExp(rule.regex);
}

test.each(['admin', 'website'])('the %s site never caches its pages', (target) => {
  const pages = noCachePattern(target);
  for (const path of ['/', '/login', '/guests', '/home', '/shelf', '/games/catan']) {
    expect(path).toMatch(pages);
  }
  for (const asset of ['/assets/index-a1b2c3.js', '/share/website.jpg', '/manifest.webmanifest']) {
    expect(asset).not.toMatch(pages);
  }
});
