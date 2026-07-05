import clsx from 'clsx';
import { Logo } from '@/components/brand';
import cta from './cta.module.css';
import styles from './SiteNav.module.css';

const LINKS = [
  { href: '#about', label: 'The lounge' },
  { href: '#offerings', label: 'What we offer' },
  { href: '#gallery', label: 'Gallery' },
  { href: '#games', label: 'Games' },
  { href: '#visit', label: 'Visit' },
];

/** Sticky site header: brand wordmark, section anchors, live-availability CTA. */
export function SiteNav() {
  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <a href="#top" className={styles.brand} aria-label="The Social Cue — back to top">
          <Logo variant="wordmark" size={34} />
        </a>
        <nav className={styles.links} aria-label="Sections">
          {LINKS.map((link) => (
            <a key={link.href} className={styles.link} href={link.href}>
              {link.label}
            </a>
          ))}
        </nav>
        <a className={clsx(cta.primary, styles.cta)} href="#live">
          <span className={styles.liveDot} aria-hidden="true" />
          Live availability
        </a>
      </div>
    </header>
  );
}
