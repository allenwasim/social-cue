const HEAD_START = '<!--shell-head:start-->';
const HEAD_END = '<!--shell-head:end-->';
const EMPTY_ROOT = '<div id="root"></div>';

export interface PrerenderedPage {
  /** Replaces everything between the shell-head markers in index.html. */
  head: string;
  /** Server-rendered markup placed inside #root. */
  body: string;
}

/** Builds a page from the built index.html: page-specific head, prerendered body. */
export function injectIntoShell(template: string, page: PrerenderedPage): string {
  const start = template.indexOf(HEAD_START);
  const end = template.indexOf(HEAD_END);
  if (start === -1 || end === -1 || end < start) {
    throw new Error('index.html is missing the <!--shell-head:start/end--> markers');
  }
  if (template.split(EMPTY_ROOT).length !== 2) {
    throw new Error(`index.html must contain exactly one ${EMPTY_ROOT}`);
  }
  const withHead = template.slice(0, start) + page.head + template.slice(end + HEAD_END.length);
  // A replacer function, so "$&" and friends in the markup are left alone.
  return withHead.replace(EMPTY_ROOT, () => `<div id="root">${page.body}</div>`);
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Class names in the prerendered markup that the client stylesheet never
 * defines. The server and client builds hash CSS-module names independently;
 * if they ever disagree, hydration keeps the server's class attributes and
 * the page renders unstyled, so the build checks for it.
 */
export function findUnstyledClasses(html: string, css: string): string[] {
  const used = new Set<string>();
  for (const match of html.matchAll(/\sclass="([^"]*)"/g)) {
    for (const name of (match[1] ?? '').split(/\s+/)) {
      if (name) used.add(name);
    }
  }
  return [...used]
    .filter((name) => !new RegExp(`\\.${escapeRegExp(name)}(?![\\w-])`).test(css))
    .sort();
}
