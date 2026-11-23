/**
 * Writes the build-time pages into dist, each made from the built index.html:
 * - home.html: /home's head and server-rendered markup, so crawlers, link
 *   previews and first paint get the real page;
 * - site.html: the built index.html as it is, the shell for the website's
 *   other pages;
 * - index.html, replaced: the staff panel's shell, with its own link preview
 *   and kept out of search results. It has to be index.html: Hosting serves
 *   that file for `/` before any rewrite, and `/` is the staff floor.
 * firebase.json routes each site's paths to these. Runs after `vite build`
 * and the SSR build of src/prerender/entry.ts (see `build` in package.json).
 */
import { readdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

interface PrerenderEntry {
  renderHomePage: (template: string) => string;
  renderStaffPage: (template: string) => string;
  findUnstyledClasses: (html: string, css: string) => string[];
}

const projectRoot = path.resolve(import.meta.dirname, '..');
const distDir = path.join(projectRoot, 'dist');
const ssrDir = path.join(projectRoot, 'dist-ssr');

const entry = (await import(pathToFileURL(path.join(ssrDir, 'entry.js')).href)) as PrerenderEntry;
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
await writeFile(path.join(distDir, 'site.html'), template);
await writeFile(path.join(distDir, 'index.html'), entry.renderStaffPage(template));
await rm(ssrDir, { recursive: true, force: true });
console.log(`prerendered /home → dist/home.html (${Math.round(page.length / 1024)} kB)`);
console.log('website shell → dist/site.html; staff panel shell → dist/index.html');
