import type { ReactNode } from 'react';
import { SiteFooter } from './SiteFooter';
import { SiteNav, type SiteLinkBase } from './SiteNav';
import styles from './SitePage.module.css';

interface SitePageProps {
  children: ReactNode;
  /** Null until mounted — see useClock. */
  now: Date | null;
  /** Where section links point: '' on /home itself, '/home' from other pages. */
  linkBase?: SiteLinkBase;
  /** The page has an events section for the header to link to. */
  showEvents?: boolean;
}

/** The public site's frame: skip link, floating header, page content, footer. */
export function SitePage({ children, now, linkBase = '', showEvents = false }: SitePageProps) {
  return (
    <div id="top" className={styles.page}>
      <a className={styles.skipLink} href="#main">
        Skip to content
      </a>
      <SiteNav linkBase={linkBase} showEvents={showEvents} />
      <main id="main">{children}</main>
      <SiteFooter now={now} linkBase={linkBase} />
    </div>
  );
}
