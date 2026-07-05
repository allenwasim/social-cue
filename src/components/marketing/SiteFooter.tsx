import { InstagramIcon } from '@/components/brand';
import {
  VENUE_ADDRESS,
  VENUE_CONTACT_DISPLAY,
  VENUE_CONTACT_TEL,
  VENUE_INSTAGRAM_HANDLE,
  VENUE_INSTAGRAM_URL,
} from '@/lib/venue';
import styles from './SiteFooter.module.css';

/** Ink-dark closing strip with the cream lockup and contact essentials. */
export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <img
          className={styles.logo}
          src="/logo-stacked-dark.png"
          alt="The Social Cue — Recreational Lounge"
          height={72}
          loading="lazy"
        />
        <p className={styles.address}>{VENUE_ADDRESS}</p>
        <div className={styles.links}>
          <a className={styles.link} href={VENUE_CONTACT_TEL}>
            {VENUE_CONTACT_DISPLAY}
          </a>
          <a
            className={styles.link}
            href={VENUE_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            <InstagramIcon size={16} />@{VENUE_INSTAGRAM_HANDLE}
          </a>
        </div>
        <p className={styles.smallPrint}>
          © {new Date().getFullYear()} The Social Cue · Recreational Lounge
        </p>
      </div>
    </footer>
  );
}
