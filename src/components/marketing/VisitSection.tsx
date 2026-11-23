import clsx from 'clsx';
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
import { Section, SectionHeading } from './Section';
import cta from './cta.module.css';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './VisitSection.module.css';

/** Address, opening hours and every way to reach the lounge. */
export function VisitSection() {
  return (
    <Section id="visit" accent="olive" print>
      <div className={styles.grid}>
        <div className={styles.details}>
          <Reveal>
            <SectionHeading sectionId="visit">
              Find us by <em>the beach</em>
            </SectionHeading>
          </Reveal>
          <Reveal delayMs={80}>
            <address className={styles.address}>{VENUE_ADDRESS}</address>
          </Reveal>
          <Reveal delayMs={140} className={cta.row}>
            <a
              className={clsx(cta.button, cta.marigold)}
              href={VENUE_MAPS_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              Get directions
            </a>
            <a className={clsx(cta.button, cta.maroon)} href={VENUE_CONTACT_TEL}>
              Call {VENUE_CONTACT_DISPLAY}
            </a>
            <a
              className={clsx(cta.button, cta.paper)}
              href={VENUE_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <InstagramIcon size={20} className={cta.icon} />@{VENUE_INSTAGRAM_HANDLE}
            </a>
          </Reveal>
        </div>

        <Reveal delayMs={160} className={styles.hoursCell}>
          <div className={clsx(stampEdge.stamp, styles.hoursStamp)}>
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
            </div>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}
