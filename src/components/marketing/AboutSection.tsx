import clsx from 'clsx';
import { PHOTOS } from '@/assets/photos';
import { SymbolPrint } from '@/components/brand';
import { PhotoCarousel } from './PhotoCarousel';
import { Reveal } from './Reveal';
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
    <Section id="about" tone="teal" className={styles.about}>
      <SymbolPrint fadeTop className={styles.print} />
      <div className={styles.grid}>
        <div className={styles.copy}>
          <Reveal>
            <SectionHeading sectionId="about">
              What is <em>The Social Cue?</em>
            </SectionHeading>
          </Reveal>
          <Reveal delayMs={80}>
            <p className={styles.body}>
              Four board-game tables, three premium pool tables and a private projector lounge, a
              short walk from Calicut Beach. Come for a frame, stay for the night.
            </p>
          </Reveal>
          <Reveal delayMs={160} className={cta.row}>
            <a className={clsx(cta.button, cta.marigold, cta.onColour)} href="#play">
              Pick your game
            </a>
            <a className={clsx(cta.button, cta.paper, cta.onColour)} href="#visit">
              Find us
            </a>
          </Reveal>
        </div>

        <Reveal delayMs={120} className={styles.media}>
          <PhotoCarousel
            photos={SLIDES}
            label="Photos from the lounge"
            ringText="The Social Cue • Kuttichira • Calicut • Good games • Great company • "
          />
        </Reveal>
      </div>
    </Section>
  );
}
