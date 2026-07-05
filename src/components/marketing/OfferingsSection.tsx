import clsx from 'clsx';
import { PHOTOS, type VenuePhoto } from '@/assets/photos';
import { Photo } from './Photo';
import { Reveal } from './Reveal';
import { Section } from './Section';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './OfferingsSection.module.css';

interface Offering {
  title: string;
  copy: string;
  photo: VenuePhoto;
  accent: 'yellow' | 'green' | 'red';
}

const OFFERINGS: Offering[] = [
  {
    title: 'Board games',
    copy: 'A shelf stacked with classics and new favourites — Catan, carrom, chess and plenty more. Staff will happily teach you the rules.',
    photo: PHOTOS.catanTable,
    accent: 'yellow',
  },
  {
    title: 'Pool tables',
    copy: 'Premium full-size tables with proper cloth, straight cues and good lighting. Rack up for a quick frame or settle in for the night.',
    photo: PHOTOS.poolBalls,
    accent: 'green',
  },
  {
    title: 'Projector room',
    copy: 'A private room with a big screen for movie nights, console sessions, match screenings, parties and birthdays. Book it for your group.',
    photo: PHOTOS.matchNight,
    accent: 'red',
  },
];

/** The three things people come for, as a row of oversized stamps. */
export function OfferingsSection() {
  return (
    <Section
      id="offerings"
      number="02"
      title="Pick your game"
      accent="yellow"
      lede="Three ways to spend an evening — or one long night across all three."
    >
      <div className={styles.grid}>
        {OFFERINGS.map((offering, i) => (
          <Reveal key={offering.title} delayMs={i * 110}>
            <article className={clsx(styles.card, stampEdge.perforated)}>
              <div className={styles.photoWrap}>
                <Photo
                  photo={offering.photo}
                  className={styles.photo}
                  sizes="(min-width: 900px) 30vw, 92vw"
                />
              </div>
              <div className={clsx(styles.panel, styles[`accent-${offering.accent}`])}>
                <h3 className={styles.cardTitle}>{offering.title}</h3>
                <p className={styles.cardCopy}>{offering.copy}</p>
              </div>
            </article>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
