import { PHOTOS } from '@/assets/photos';
import { venueHoursFor, VENUE_MAPS_URL } from '@/lib/venue';
import { Photo } from './Photo';
import { Reveal } from './Reveal';
import cta from './cta.module.css';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './Hero.module.css';

interface HeroProps {
  now: Date;
}

/** Full-bleed opening: marquee headline, venue pitch, CTAs, framed hero photo. */
export function Hero({ now }: HeroProps) {
  const hours = venueHoursFor(now);
  return (
    <div className={styles.wash}>
      <div className={styles.hero}>
        <div className={styles.copy}>
          <Reveal>
            <p className={styles.eyebrow}>Recreational lounge · Kuttichira, Kozhikode</p>
          </Reveal>
          <Reveal delayMs={80}>
            <h1 className={styles.headline}>
              Good games.
              <br />
              Great company.
            </h1>
          </Reveal>
          <Reveal delayMs={160}>
            <p className={styles.lede}>
              The Social Cue is a fun and entertainment destination near Calicut Beach — a wide
              range of board games, premium pool tables, and a private lounge with a big projector
              for movie nights, gaming sessions, parties and gatherings.
            </p>
          </Reveal>
          <Reveal delayMs={240}>
            <div className={styles.ctaRow}>
              <a className={cta.primary} href="#live">
                See live availability
              </a>
              <a
                className={cta.ghost}
                href={VENUE_MAPS_URL}
                target="_blank"
                rel="noopener noreferrer"
              >
                Get directions
              </a>
            </div>
          </Reveal>
          <Reveal delayMs={320}>
            <p className={styles.openLine}>
              <span className={styles.openDot} aria-hidden="true" />
              Today · {hours.open} – {hours.close}
            </p>
          </Reveal>
        </div>

        <Reveal delayMs={200} className={styles.photoCol}>
          <figure className={styles.photoFrame}>
            <div className={stampEdge.perforated}>
              <Photo
                photo={PHOTOS.gameNight}
                className={styles.photo}
                sizes="(min-width: 900px) 46vw, 92vw"
                eager
              />
            </div>
            <img
              className={styles.sticker}
              src="/logo-mark-clear.png"
              alt=""
              aria-hidden="true"
              width={120}
              height={82}
              loading="eager"
            />
          </figure>
        </Reveal>
      </div>
    </div>
  );
}
