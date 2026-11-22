import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { HomeView } from '@/components/marketing';
import { HOME_PATH } from '@/lib/seo';
import { buildHomeHead } from './head';
import { injectIntoShell } from './shell';

export { findUnstyledClasses } from './shell';

/**
 * /home exactly as the browser's first render produces it — floor status
 * still loading, no clock — so hydrateRoot can adopt it as-is.
 */
export function renderHomeBody(): string {
  return renderToString(
    <StaticRouter location={HOME_PATH}>
      <HomeView status={null} loading error={null} now={null} />
    </StaticRouter>,
  );
}

/** The complete /home document, built from the client build's index.html. */
export function renderHomePage(template: string): string {
  return injectIntoShell(template, { head: buildHomeHead(), body: renderHomeBody() });
}
