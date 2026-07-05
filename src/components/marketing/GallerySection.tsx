import clsx from 'clsx';
import { PHOTOS, type VenuePhoto } from '@/assets/photos';
import { Photo } from './Photo';
import { Reveal } from './Reveal';
import { Section } from './Section';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './GallerySection.module.css';

const SHOTS: VenuePhoto[] = [
  PHOTOS.carromWindow,
  PHOTOS.chessFocus,
  PHOTOS.snookerNight,
  PHOTOS.boardGameTable,
  PHOTOS.carromFriends,
  PHOTOS.loungeTable,
];

/** Nights at the lounge, laid out like stamps on a collector's sheet. */
export function GallerySection() {
  return (
    <Section id="gallery" number="04" title="Nights at the Cue" accent="orange">
      <div className={styles.grid}>
        {SHOTS.map((photo, i) => (
          <Reveal key={photo.webp} delayMs={i * 70} className={styles.cell}>
            <figure className={clsx(styles.frame, stampEdge.perforated)}>
              <Photo photo={photo} className={styles.photo} sizes="(min-width: 900px) 33vw, 46vw" />
            </figure>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
