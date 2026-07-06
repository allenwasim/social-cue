import { PHOTOS } from '@/assets/photos';
import { Photo } from './Photo';
import { Reveal } from './Reveal';
import { Section } from './Section';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './AboutSection.module.css';

/** The venue's story: what the place is and who it's for. */
export function AboutSection() {
  return (
    <Section
      id="about"
      number="01"
      title="A lounge built for slow evenings"
      tone="tint"
      accent="teal"
    >
      <div className={styles.grid}>
        <Reveal className={styles.text}>
          <p className={styles.para}>
            Steps from Calicut Beach, The Social Cue is where friends, families and groups come to
            unplug — pull a board game off the shelf, chalk a cue, or book the private lounge for a
            movie night that runs long.
          </p>
          <p className={styles.para}>
            No rush, no noise you didn&apos;t make yourselves. Just warm lights, comfortable chairs
            and enough games that picking one becomes the first game of the night.
          </p>
          <ul className={styles.facts}>
            <li className={styles.fact}>
              <span className={styles.factValue}>4</span>
              <span className={styles.factLabel}>board game tables</span>
            </li>
            <li className={styles.fact}>
              <span className={styles.factValue}>3</span>
              <span className={styles.factLabel}>premium pool tables</span>
            </li>
            <li className={styles.fact}>
              <span className={styles.factValue}>1</span>
              <span className={styles.factLabel}>private projector lounge</span>
            </li>
          </ul>
        </Reveal>
        <Reveal delayMs={140} className={styles.photoCol}>
          <figure className={styles.photoFrame}>
            <div className={stampEdge.perforated}>
              <Photo
                photo={PHOTOS.loungeGathering}
                className={styles.photo}
                sizes="(min-width: 900px) 40vw, 92vw"
              />
            </div>
          </figure>
        </Reveal>
      </div>
    </Section>
  );
}
