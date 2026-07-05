import { InstagramIcon } from '@/components/brand';
import {
  VENUE_ADDRESS,
  VENUE_CONTACT_DISPLAY,
  VENUE_CONTACT_TEL,
  VENUE_HOURS,
  VENUE_INSTAGRAM_HANDLE,
  VENUE_INSTAGRAM_URL,
  VENUE_MAPS_URL,
} from '@/lib/venue';
import { Reveal } from './Reveal';
import { Section } from './Section';
import cta from './cta.module.css';
import styles from './VisitSection.module.css';

/** Address, opening hours and every way to reach the lounge. */
export function VisitSection() {
  return (
    <Section
      id="visit"
      number="06"
      title="Find us by the beach"
      accent="purple"
      lede="A short walk from Calicut Beach — come for a frame, stay for the night."
    >
      <div className={styles.grid}>
        <Reveal className={styles.details}>
          <address className={styles.address}>{VENUE_ADDRESS}</address>
          <div className={styles.actions}>
            <a
              className={cta.primary}
              href={VENUE_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Get directions
            </a>
            <a className={cta.ghost} href={VENUE_CONTACT_TEL}>
              Call {VENUE_CONTACT_DISPLAY}
            </a>
            <a
              className={cta.ghost}
              href={VENUE_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <InstagramIcon size={16} />@{VENUE_INSTAGRAM_HANDLE}
            </a>
          </div>
        </Reveal>
        <Reveal delayMs={140}>
          <div className={styles.hoursCard}>
            <h3 className={styles.hoursTitle}>Opening hours</h3>
            <dl className={styles.hoursList}>
              {VENUE_HOURS.map((row) => (
                <div key={row.days} className={styles.hoursRow}>
                  <dt className={styles.hoursDays}>{row.days}</dt>
                  <dd className={styles.hoursTime}>
                    {row.open} – {row.close}
                  </dd>
                </div>
              ))}
            </dl>
            <p className={styles.hoursNote}>Open every day of the week.</p>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
