import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import clsx from 'clsx';
import { PHOTOS } from '@/assets/photos';
import { CLIPS } from '@/assets/videos';
import { StampIcon, StarIcon, type StampKind } from '@/components/brand';
import { SHELF_PATH } from '@/lib/seo';
import styles from './StampBand.module.css';

interface BandStamp {
  kind: StampKind;
  label: string;
  colour: 'teal' | 'marigold' | 'olive' | 'rust' | 'crimson' | 'charcoal';
  /** Revealed across the strip on hover. */
  photo: string;
  target: { href: string } | { to: string };
}

/** The logo's six stamps, in lockup order, each pointing at where that game lives. */
const STAMPS: BandStamp[] = [
  {
    kind: 'dice',
    label: 'Board games',
    colour: 'teal',
    photo: PHOTOS.catanTable.smallWebp,
    target: { to: SHELF_PATH },
  },
  {
    kind: 'cards',
    label: 'Card games',
    colour: 'marigold',
    photo: PHOTOS.gameNight.webp,
    target: { to: SHELF_PATH },
  },
  {
    kind: 'eightBall',
    label: 'Pool',
    colour: 'olive',
    photo: PHOTOS.poolBalls.smallWebp,
    target: { href: '#live' },
  },
  {
    kind: 'carrom',
    label: 'Carrom',
    colour: 'rust',
    photo: PHOTOS.carromWindow.smallWebp,
    target: { href: '#play' },
  },
  {
    kind: 'controller',
    label: 'Console',
    colour: 'crimson',
    photo: CLIPS.privateLounge.poster,
    target: { href: '#lounge' },
  },
  {
    kind: 'projector',
    label: 'Movie nights',
    colour: 'charcoal',
    photo: CLIPS.privateLounge.poster,
    target: { href: '#lounge' },
  },
];

const TICKER =
  'Good games • Great company • Board games • Pool • Carrom • Console nights • Movie nights • ';

const LINE = 'Six ways to play';

/** Copies of the line after the heading itself; the drift loops over half the run. */
const LINE_ECHOES = [1, 2, 3];

/**
 * The line and its star in the site's text-selection colours, as if someone
 * had just dragged across them. The star is aria-hidden, so the heading still
 * reads "Six ways to play".
 */
function HighlightedLine() {
  return (
    <span className={styles.highlight}>
      {LINE}
      <StarIcon className={styles.lineStar} />
    </span>
  );
}

/**
 * A giant 8-ball in brand colours — the band's rolling emblem. The wrapper
 * holds the position and the printed shadow so the shadow stays put while
 * the ball turns.
 */
function EightBall() {
  return (
    <span className={styles.emblem} aria-hidden="true">
      <svg className={styles.ballSpin} viewBox="0 0 200 200" focusable="false">
        <circle className={styles.ball} cx="100" cy="100" r="98" />
        <circle className={styles.face} cx="100" cy="92" r="46" />
        <text
          className={styles.eight}
          x="100"
          y="94"
          textAnchor="middle"
          dominantBaseline="central"
        >
          8
        </text>
        <path className={styles.shine} d="M40 78a64 64 0 0 1 34-40" />
      </svg>
    </span>
  );
}

function StripContent({ stamp }: { stamp: BandStamp }) {
  return (
    <>
      <StampIcon kind={stamp.kind} size={64} className={styles.stripIcon} />
      <span className={styles.stripLabel}>{stamp.label}</span>
    </>
  );
}

/**
 * Closing brand moment before the footer, after the band on holeymoley.com.au:
 * the line in giant marquee type drifting sideways (and further as the page
 * scrolls past), a rolling 8-ball, a ticker, and the logo's six stamps as
 * tall colour strips that turn into photos on hover.
 */
export function StampBand() {
  return (
    <section className={styles.band} aria-labelledby="six-ways-title">
      <div className={styles.marquee}>
        <div className={styles.lineTrack}>
          <h2 id="six-ways-title" className={styles.bigType}>
            <HighlightedLine />
          </h2>
          {LINE_ECHOES.map((echo) => (
            <span key={echo} className={styles.bigType} aria-hidden="true">
              <HighlightedLine />
            </span>
          ))}
        </div>
        <EightBall />
      </div>

      <div className={styles.ticker} aria-hidden="true">
        <div className={styles.track}>
          <span className={styles.run}>{TICKER}</span>
          <span className={styles.run}>{TICKER}</span>
        </div>
      </div>

      <ul className={styles.strips}>
        {STAMPS.map((stamp) => (
          <li
            key={stamp.kind}
            className={clsx(styles.strip, styles[stamp.colour])}
            style={{ '--strip-photo': `url(${stamp.photo})` } as CSSProperties}
          >
            {'to' in stamp.target ? (
              <Link className={styles.stripLink} to={stamp.target.to}>
                <StripContent stamp={stamp} />
              </Link>
            ) : (
              <a className={styles.stripLink} href={stamp.target.href}>
                <StripContent stamp={stamp} />
              </a>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
