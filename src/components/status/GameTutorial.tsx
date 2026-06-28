import { TutorialContent } from './TutorialContent';
import styles from './GameTutorial.module.css';

interface GameTutorialProps {
  description: string;
  images: string[];
}

/** Indices (0-based) referenced inline via [image:N] tokens. */
function referencedIndices(text: string): Set<number> {
  const set = new Set<number>();
  for (const m of text.matchAll(/\[image:(\d+)\]/g)) {
    set.add(Number(m[1]) - 1);
  }
  return set;
}

/**
 * Renders a game's how-to-play: a hero image, the structured tutorial (with any
 * inline [image:N] placements), and a trailing gallery of every photo that
 * wasn't placed inline — so all uploaded images always appear.
 */
export function GameTutorial({ description, images }: GameTutorialProps) {
  const referenced = referencedIndices(description);
  const heroShown = images.length > 0 && !referenced.has(0);
  const leftover = images
    .map((src, i) => ({ src, i }))
    .filter(({ i }) => !referenced.has(i) && !(heroShown && i === 0));

  return (
    <div className={styles.wrap}>
      {heroShown && images[0] ? (
        <img className={styles.hero} src={images[0]} alt="" referrerPolicy="no-referrer" />
      ) : null}
      <TutorialContent text={description} images={images} />
      {leftover.length > 0 ? (
        <div className={styles.gallery}>
          {leftover.map(({ src, i }) => (
            <img
              key={i}
              className={styles.galleryImage}
              src={src}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
