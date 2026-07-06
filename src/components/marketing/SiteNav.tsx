import { useState } from 'react';
import clsx from 'clsx';
import { Logo } from '@/components/brand';
import cta from './cta.module.css';
import styles from './SiteNav.module.css';

const LINKS = [
  { href: '#about', label: 'The lounge' },
  { href: '#offerings', label: 'What we offer' },
  { href: '#live', label: 'Live availability' },
  { href: '#gallery', label: 'Gallery' },
  { href: '#games', label: 'Games' },
  { href: '#visit', label: 'Visit' },
];

/**
 * Sticky site header: brand lockup, section anchors (inline on desktop,
 * behind a menu button on phones), live-availability CTA.
 */
export function SiteNav() {
  const [menuOpen, setMenuOpen] = useState(false);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <a
          href="#top"
          className={styles.brand}
          aria-label="The Social Cue — back to top"
          onClick={closeMenu}
        >
          <Logo variant="lockup" size={64} />
        </a>
        <nav className={styles.links} aria-label="Sections">
          {LINKS.filter((link) => link.href !== '#live').map((link) => (
            <a key={link.href} className={styles.link} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
        <div className={styles.actions}>
          <a className={clsx(cta.primary, styles.cta)} href="#live" onClick={closeMenu}>
            <span className={styles.liveDot} aria-hidden="true" />
            Live availability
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
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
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
          {LINKS.map((link) => (
            <a key={link.href} className={styles.menuLink} href={link.href} onClick={closeMenu}>
              {link.label}
            </a>
          ))}
        </nav>
      ) : null}
    </header>
  );
}
