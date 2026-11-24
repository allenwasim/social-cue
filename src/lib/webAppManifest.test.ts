import { FLOOR_PATH } from '@/routes/paths';

/**
 * Each Hosting site answers /manifest.webmanifest with its own copy, so the
 * installed staff app opens the staff panel wherever it was installed from.
 */

interface Manifest {
  id: string;
  start_url: string;
  display: string;
  icons: { sizes: string }[];
}

interface Rewrite {
  source?: string;
  regex?: string;
  destination: string;
}

interface FirebaseConfig {
  hosting: { target: string; rewrites: Rewrite[] }[];
}

const firebaseConfig = import.meta.glob<FirebaseConfig>('/firebase.json', {
  import: 'default',
  eager: true,
})['/firebase.json'];

const manifests = import.meta.glob<string>('/public/manifests/*.webmanifest', {
  query: '?raw',
  import: 'default',
  eager: true,
});

function site(target: string): Rewrite[] {
  const config = firebaseConfig?.hosting.find((entry) => entry.target === target);
  if (!config) throw new Error(`no ${target} site in firebase.json`);
  return config.rewrites;
}

function servedManifest(target: string): Manifest {
  const rule = site(target).find((rewrite) => rewrite.source === '/manifest.webmanifest');
  const raw = rule ? manifests[`/public${rule.destination}`] : undefined;
  if (!raw) throw new Error(`${target} serves no manifest file for /manifest.webmanifest`);
  return JSON.parse(raw) as Manifest;
}

/** The page a site serves for a path, from its rewrites (first match wins). */
function pageFor(target: string, path: string): string | undefined {
  return site(target).find(
    (rewrite) =>
      rewrite.source === path ||
      rewrite.source === '**' ||
      (rewrite.regex !== undefined && new RegExp(rewrite.regex).test(path)),
  )?.destination;
}

test.each(['admin', 'website'])('the %s site serves an installable manifest', (target) => {
  const manifest = servedManifest(target);
  expect(manifest.display).toBe('standalone');
  // One app identity everywhere, so existing installs update rather than duplicate.
  expect(manifest.id).toBe('/');
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(
    expect.arrayContaining(['192x192', '512x512']),
  );
});

test('the admin site’s app opens the staff floor at /', () => {
  expect(servedManifest('admin').start_url).toBe('/');
  expect(pageFor('admin', '/')).toBe('/index.html');
});

test('socialcue.in’s app opens the staff sign-in, never the redirected home page', () => {
  const start = servedManifest('website').start_url;
  expect(start).not.toBe('/');
  expect(pageFor('website', start)).toBe('/index.html');
});

test('reloading the floor on socialcue.in keeps the staff panel instead of the website', () => {
  // socialcue.in redirects `/` to /home, so the floor must live elsewhere.
  expect(FLOOR_PATH).not.toBe('/');
  expect(pageFor('website', FLOOR_PATH)).toBe('/index.html');
  expect(pageFor('admin', FLOOR_PATH)).toBe('/index.html');
});
