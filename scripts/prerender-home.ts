/**
 * Writes dist/home.html: the built index.html with /home's head and
 * server-rendered markup, so crawlers, link previews and first paint get the
 * real page. Runs after `vite build` and the SSR build of
 * src/prerender/home.tsx (see the `build` script in package.json).
 */
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

interface PrerenderEntry {
  renderHomePage: (template: string) => string;
  findUnstyledClasses: (html: string, css: string) => string[];
}

const projectRoot = path.resolve(import.meta.dirname, '..');
const distDir = path.join(projectRoot, 'dist');
const ssrDir = path.join(projectRoot, 'dist-ssr');

const entry = (await import(pathToFileURL(path.join(ssrDir, 'home.js')).href)) as PrerenderEntry;
const template = await readFile(path.join(distDir, 'index.html'), 'utf8');
const page = entry.renderHomePage(template);

const assetsDir = path.join(distDir, 'assets');
const cssFiles = (await readdir(assetsDir)).filter((file) => file.endsWith('.css'));
const css = (
  await Promise.all(cssFiles.map((file) => readFile(path.join(assetsDir, file), 'utf8')))
).join('\n');

const unstyled = entry.findUnstyledClasses(page, css);
if (unstyled.length > 0) {
  throw new Error(
    `Prerendered /home uses classes the client CSS does not define: ${unstyled.join(', ')}`,
  );
}

await writeFile(path.join(distDir, 'home.html'), page);
await rm(ssrDir, { recursive: true, force: true });
console.log(`prerendered /home → dist/home.html (${Math.round(page.length / 1024)} kB)`);
