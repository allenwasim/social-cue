import clsx from 'clsx';
import { PHOTOS } from '@/assets/photos';
import { PhotoCarousel } from './PhotoCarousel';
import { Section, SectionHeading } from './Section';
import cta from './cta.module.css';
import styles from './AboutSection.module.css';

const SLIDES = [
  PHOTOS.loungeGathering,
  PHOTOS.poolBalls,
  PHOTOS.chessFocus,
  PHOTOS.boardGameTable,
  PHOTOS.carromWindow,
  PHOTOS.snookerNight,
  PHOTOS.loungeTable,
];

/** What the place is, in one line, beside a carousel of real nights at the lounge. */
export function AboutSection() {
  return (
    <Section id="about" tone="teal" print="fade-top" className={styles.about}>
      <div className={styles.grid}>
        <div className={styles.copy}>
          <SectionHeading sectionId="about">
            What is <em>The Social Cue?</em>
          </SectionHeading>
          <p className={styles.body}>
            Four board-game tables, three premium pool tables and a private projector lounge, a
            short walk from Calicut Beach. Come for a frame, stay for the night.
          </p>
          <div className={cta.row}>
            <a className={clsx(cta.button, cta.marigold, cta.onColour)} href="#play">
              Pick your game
            </a>
            <a className={clsx(cta.button, cta.paper, cta.onColour)} href="#visit">
              Find us
            </a>
          </div>
        </div>

        <div className={styles.media}>
          <PhotoCarousel
            photos={SLIDES}
            label="Photos from the lounge"
            ringText="The Social Cue • Kuttichira • Calicut • Good games • Great company • "
          />
        </div>
      </div>
    </Section>
  );
}
