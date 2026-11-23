import clsx from 'clsx';
import { CLIPS } from '@/assets/videos';
import { InstagramIcon } from '@/components/brand';
import {
  VENUE_CONTACT_DISPLAY,
  VENUE_CONTACT_TEL,
  VENUE_INSTAGRAM_HANDLE,
  VENUE_INSTAGRAM_URL,
} from '@/lib/venue';
import { AmbientVideo } from './AmbientVideo';
import { Reveal } from './Reveal';
import { Section, SectionHeading } from './Section';
import cta from './cta.module.css';
import styles from './LoungeSection.module.css';

/** The private projector room — the one thing guests book ahead for. */
export function LoungeSection() {
  return (
    <Section id="lounge" accent="teal" print>
      <div className={styles.grid}>
        <Reveal className={styles.media}>
          <div className={styles.disc}>
            <AmbientVideo clip={CLIPS.privateLounge} className={styles.video} />
          </div>
        </Reveal>

        <div className={styles.copy}>
          <Reveal>
            <SectionHeading sectionId="lounge">
              More than just <em>a game night</em>
            </SectionHeading>
          </Reveal>
          <Reveal delayMs={80}>
            <p className={styles.body}>
              Book your own room with a big projector screen and a console — for movie nights, match
              screenings, birthdays and parties.
            </p>
          </Reveal>
          <Reveal delayMs={160} className={cta.row}>
            <a className={clsx(cta.button, cta.marigold)} href={VENUE_CONTACT_TEL}>
              Call {VENUE_CONTACT_DISPLAY}
            </a>
            <a
              className={clsx(cta.button, cta.maroon)}
              href={VENUE_INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Message us on Instagram, @${VENUE_INSTAGRAM_HANDLE}`}
            >
              <InstagramIcon size={20} className={cta.icon} />
              Message us
            </a>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}
