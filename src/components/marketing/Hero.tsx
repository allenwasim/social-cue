import clsx from 'clsx';
import { PHOTOS } from '@/assets/photos';
import { Arcs, Starburst, SymbolPrint } from '@/components/brand';
import { Photo } from './Photo';
import cta from './cta.module.css';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './Hero.module.css';

/**
 * The opening: what the place is and where, the brand line in the marquee
 * face, two ways in, and the game-night photo as one big stamp rising out of
 * the arcs. Deliberately not scroll-revealed — it is the first paint and the
 * page's largest element.
 */
export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <SymbolPrint ink="maroon" />
      <div className={styles.copy}>
        <h1 id="hero-title" className={styles.title}>
          <span className={styles.kicker}>Board games, pool &amp; a private lounge in Calicut</span>
          <span className={styles.headline}>
            Good games. <em>Great company.</em>
          </span>
        </h1>
        <div className={clsx(cta.rowCentered, styles.actions)}>
          <a className={clsx(cta.button, cta.marigold)} href="#live">
            See what’s free
          </a>
          <a className={clsx(cta.button, cta.maroon)} href="#lounge">
            Book the lounge
          </a>
        </div>
      </div>

      <div className={styles.stage}>
        <div className={styles.arcs}>
          <Arcs bands={['marigold', 'rust', 'crimson', 'maroon']} core="teal" />
        </div>
        <figure className={styles.frame}>
          <div className={clsx(stampEdge.stamp, styles.stamp)}>
            <Photo
              photo={PHOTOS.gameNight}
              className={styles.photo}
              sizes="(min-width: 1120px) 980px, 92vw"
              eager
            />
          </div>
          <Starburst className={styles.sticker}>Open daily till 1 am</Starburst>
        </figure>
      </div>
    </section>
  );
}
