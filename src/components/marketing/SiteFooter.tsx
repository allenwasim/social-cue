import { Link } from 'react-router';
import clsx from 'clsx';
import { Arcs, InstagramIcon, SymbolPrint } from '@/components/brand';
import { SHELF_PATH } from '@/lib/seo';
import {
  VENUE_ADDRESS,
  VENUE_CONTACT_DISPLAY,
  VENUE_CONTACT_TEL,
  VENUE_INSTAGRAM_HANDLE,
  VENUE_INSTAGRAM_URL,
  VENUE_MAPS_URL,
} from '@/lib/venue';
import type { SiteLinkBase } from './SiteNav';
import styles from './SiteFooter.module.css';

interface SiteFooterProps {
  /** Null until mounted; the copyright year waits for the real clock. */
  now: Date | null;
  /** Where section links point: '' on /home itself, '/home' from other pages. */
  linkBase?: SiteLinkBase;
}

/** Teal closing sheet: lockup, link columns under stamp-coloured labels, and the sunrise. */
export function SiteFooter({ now, linkBase = '' }: SiteFooterProps) {
  const section = (hash: string) => `${linkBase}${hash}`;
  return (
    <footer className={styles.footer}>
      <SymbolPrint className={styles.print} />
      <div className={styles.inner}>
        <img
          className={styles.logo}
          src="/logo-stacked-dark.png"
          alt="The Social Cue — Recreational Lounge"
          width={800}
          height={348}
          loading="lazy"
          decoding="async"
        />

        <div className={styles.columns}>
          <nav className={styles.column} aria-labelledby="footer-lounge">
            <h2 id="footer-lounge" className={clsx(styles.label, styles.marigold)}>
              The lounge
            </h2>
            <ul className={styles.list}>
              <li>
                <a className={styles.link} href={section('#about')}>
                  About the lounge
                </a>
              </li>
              <li>
                <a className={styles.link} href={section('#play')}>
                  Pick your game
                </a>
              </li>
              <li>
                <a className={styles.link} href={section('#lounge')}>
                  Private lounge
                </a>
              </li>
            </ul>
          </nav>

          <nav className={styles.column} aria-labelledby="footer-info">
            <h2 id="footer-info" className={clsx(styles.label, styles.crimson)}>
              Handy info
            </h2>
            <ul className={styles.list}>
              <li>
                <a className={styles.link} href={section('#live')}>
                  Live tables
                </a>
              </li>
              <li>
                <Link className={styles.link} to={SHELF_PATH}>
                  Games shelf
                </Link>
              </li>
              <li>
                <a className={styles.link} href={section('#visit')}>
                  Opening hours
                </a>
              </li>
            </ul>
          </nav>

          <section className={styles.column} aria-labelledby="footer-contact">
            <h2 id="footer-contact" className={clsx(styles.label, styles.rust)}>
              Get in touch
            </h2>
            <ul className={styles.list}>
              <li>
                <a className={styles.link} href={VENUE_CONTACT_TEL}>
                  Call {VENUE_CONTACT_DISPLAY}
                </a>
              </li>
              <li>
                <a
                  className={styles.link}
                  href={VENUE_INSTAGRAM_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <InstagramIcon size={18} />@{VENUE_INSTAGRAM_HANDLE}
                </a>
              </li>
              <li>
                <a
                  className={styles.link}
                  href={VENUE_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Get directions
                </a>
              </li>
            </ul>
            <address className={styles.address}>{VENUE_ADDRESS}</address>
          </section>
        </div>
      </div>

      <div className={styles.sunrise}>
        <div className={styles.arcs}>
          <Arcs bands={['marigold', 'rust', 'crimson', 'maroon']} core="paper" />
        </div>
        <div className={styles.dome}>
          <a
            className={styles.social}
            href={VENUE_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`The Social Cue on Instagram, @${VENUE_INSTAGRAM_HANDLE}`}
          >
            <InstagramIcon size={24} />
          </a>
          <p className={styles.smallPrint}>
            © {now ? `${now.getFullYear()} ` : ''}The Social Cue · Recreational Lounge, Kozhikode
          </p>
        </div>
      </div>
    </footer>
  );
}
