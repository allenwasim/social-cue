import clsx from 'clsx';
import { PHOTOS, type VenuePhoto } from '@/assets/photos';
import { CLIPS, type VenueClip } from '@/assets/videos';
import { AmbientVideo } from './AmbientVideo';
import { Photo } from './Photo';
import { Reveal } from './Reveal';
import { Section } from './Section';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './OfferingsSection.module.css';

type OfferingMedia = { kind: 'photo'; photo: VenuePhoto } | { kind: 'video'; clip: VenueClip };

interface Offering {
  title: string;
  copy: string;
  media: OfferingMedia;
  accent: 'yellow' | 'green' | 'red';
}

const OFFERINGS: Offering[] = [
  {
    title: 'Board games',
    copy: 'A shelf stacked with classics and new favourites — Catan, carrom, chess and plenty more. Staff will happily teach you the rules.',
    media: { kind: 'photo', photo: PHOTOS.catanTable },
    accent: 'yellow',
  },
  {
    title: 'Pool tables',
    copy: 'Premium full-size tables with proper cloth, straight cues and good lighting. Rack up for a quick frame or settle in for the night.',
    media: { kind: 'video', clip: CLIPS.poolHall },
    accent: 'green',
  },
  {
    title: 'Private lounge',
    copy: 'Your own room with a big projector screen — movie nights, console sessions, match screenings, parties and birthdays. Book it for your group.',
    media: { kind: 'video', clip: CLIPS.privateLounge },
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
                {offering.media.kind === 'video' ? (
                  <AmbientVideo clip={offering.media.clip} className={styles.photo} />
                ) : (
                  <Photo
                    photo={offering.media.photo}
                    className={styles.photo}
                    sizes="(min-width: 900px) 30vw, 92vw"
                  />
                )}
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
