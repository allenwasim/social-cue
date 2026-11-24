import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { SHELF_PATH } from '@/lib/seo';
import { VENUE_CONTACT_DISPLAY, VENUE_CONTACT_TEL } from '@/lib/venue';
import styles from './SiteNav.module.css';

/** '' when the header sits on /home itself, '/home' on every other public page. */
export type SiteLinkBase = '' | '/home';

type NavLink = { label: string } & ({ hash: string } | { to: string });

/** The desktop pill. The live board has its own button, so it is not repeated here. */
const PILL_LINKS: NavLink[] = [
  { hash: '#about', label: 'The lounge' },
  { hash: '#play', label: 'Play' },
  { hash: '#lounge', label: 'Private lounge' },
  { to: SHELF_PATH, label: 'Games' },
  { hash: '#visit', label: 'Visit' },
];

/** Listed after "The lounge" while the home page has events to show. */
const EVENTS_LINK: NavLink = { hash: '#events', label: 'Events' };

function withEvents(links: NavLink[], showEvents: boolean): NavLink[] {
  return showEvents ? [links[0]!, EVENTS_LINK, ...links.slice(1)] : links;
}

const MENU_LINKS: NavLink[] = [
  { hash: '#about', label: 'The lounge' },
  { hash: '#play', label: 'Play' },
  { hash: '#live', label: 'Live tables' },
  { hash: '#lounge', label: 'Private lounge' },
  { hash: '#reviews', label: 'Reviews' },
  { to: SHELF_PATH, label: 'Games' },
  { hash: '#visit', label: 'Visit' },
];

interface SiteNavProps {
  linkBase?: SiteLinkBase;
  /** The home page has an events section to link to. */
  showEvents?: boolean;
}

/**
 * Floating site header. Desktop: the logo hangs from the top-left as a maroon
 * tab, sections ride in a cream pill, and the live board gets the sticker
 * button. Phones: logo, live button and menu join into one pill bar.
 */
export function SiteNav({ linkBase = '', showEvents = false }: SiteNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const { pathname } = useLocation();
  const closeMenu = () => setMenuOpen(false);

  const renderLink = (link: NavLink, className: string | undefined) =>
    'to' in link ? (
      <Link
        key={link.label}
        className={className}
        to={link.to}
        aria-current={pathname === link.to ? 'page' : undefined}
        onClick={closeMenu}
      >
        {link.label}
      </Link>
    ) : (
      <a
        key={link.label}
        className={className}
        href={`${linkBase}${link.hash}`}
        onClick={closeMenu}
      >
        {link.label}
      </a>
    );

  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <a
          href={`${linkBase}#top`}
          className={styles.tab}
          aria-label="The Social Cue — back to top"
          onClick={closeMenu}
        >
          <img
            className={styles.tabLogo}
            src="/logo-stacked-dark.png"
            alt=""
            width={800}
            height={348}
            decoding="async"
          />
        </a>

        <nav className={styles.pill} aria-label="Sections">
          {withEvents(PILL_LINKS, showEvents).map((link) => renderLink(link, styles.pillLink))}
        </nav>

        <div className={styles.actions}>
          <a className={styles.cta} href={`${linkBase}#live`} onClick={closeMenu}>
            <span className={styles.liveDot} aria-hidden="true" />
            Live tables
          </a>
          <button
            type="button"
            className={styles.menuButton}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.6"
              strokeLinecap="round"
              aria-hidden="true"
            >
              {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {menuOpen ? (
        <nav id="site-menu" className={styles.menu} aria-label="Sections">
          {withEvents(MENU_LINKS, showEvents).map((link) => renderLink(link, styles.menuLink))}
          <a className={styles.menuCall} href={VENUE_CONTACT_TEL}>
            Call {VENUE_CONTACT_DISPLAY}
          </a>
        </nav>
      ) : null}
    </header>
  );
}
