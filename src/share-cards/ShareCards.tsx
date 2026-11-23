import type { CSSProperties } from 'react';
import clsx from 'clsx';
import { Timestamp } from 'firebase/firestore';
import { PHOTOS } from '@/assets/photos';
import { Arcs, Starburst, SymbolPrint } from '@/components/brand';
import { StatusFloorGrid } from '@/components/status/StatusFloorGrid';
import type { FloorStatus } from '@/lib/schemas';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './ShareCards.module.css';

/**
 * The link-preview images (Open Graph cards, 1200 × 630), built from the
 * site's own pieces so they stay on brand. Rendered to JPEG by
 * scripts/render-share-cards.ts; never part of the app bundle.
 */

/** socialcue.in: the hero, distilled. */
export function WebsiteCard() {
  return (
    <div className={clsx(styles.card, styles.website)}>
      <SymbolPrint ink="maroon" />
      <div className={styles.tab}>
        <img className={styles.tabLogo} src="/logo-stacked-dark.png" alt="" />
      </div>
      <div className={styles.copy}>
        <p className={styles.kicker}>Board games, pool &amp; a private lounge in Calicut</p>
        <p className={styles.headline}>
          Good games. <em>Great company.</em>
        </p>
        <p className={styles.address}>socialcue.in</p>
      </div>
      <div className={styles.arcs}>
        <Arcs bands={['marigold', 'rust', 'crimson', 'maroon']} core="paper" />
      </div>
      <figure className={styles.frame}>
        <div className={clsx(stampEdge.stamp, styles.stamp)}>
          <img className={styles.photo} src={PHOTOS.gameNight.jpg} alt="" />
        </div>
        <Starburst className={styles.sticker}>Open daily till 1 am</Starburst>
      </figure>
    </div>
  );
}

/** A fixed evening on the floor, so the staff card renders the same every time. */
const EVENING = new Date('2026-11-23T20:30:00+05:30');
const minutesAgo = (minutes: number) => EVENING.getTime() - minutes * 60_000;

const STAFF_FLOOR: FloorStatus = {
  updatedAt: Timestamp.fromDate(EVENING),
  tableMode: 'full',
  shopOpen: true,
  stations: [
    { id: 'board-large-full', status: 'occupied', sinceMs: minutesAgo(52) },
    { id: 'board-2', status: 'billing' },
    { id: 'board-3', status: 'available' },
    { id: 'board-4', status: 'occupied', sinceMs: minutesAgo(118) },
    { id: 'pool-1', status: 'available' },
    { id: 'pool-2', status: 'occupied', sinceMs: minutesAgo(23) },
    { id: 'pool-3', status: 'occupied', sinceMs: minutesAgo(75) },
    { id: 'ps4-1', status: 'occupied', sinceMs: minutesAgo(65) },
  ],
};

/**
 * The floor is laid out at a roomy size, where every tag and name fits on
 * one line, then printed smaller into the card.
 */
const FLOOR_SCALE = 0.6;

/** The staff panel: a back-office card that shows the floor staff run. */
export function StaffCard() {
  return (
    <div className={clsx(styles.card, styles.staff)}>
      <SymbolPrint ink="paper" />
      <div className={styles.staffCopy}>
        <img className={styles.staffLogo} src="/logo-stacked-dark.png" alt="" />
        <p className={styles.staffHeadline}>
          Staff <em>panel</em>
        </p>
        <p className={styles.staffLine}>The floor, sessions, billing and stock.</p>
        <p className={styles.staffSignIn}>Sign in with your staff Google account</p>
      </div>
      <figure className={styles.floorFrame}>
        <div className={clsx(stampEdge.stamp, styles.floorStamp)}>
          <div
            className={styles.floorScale}
            style={{ '--floor-scale': FLOOR_SCALE } as CSSProperties}
          >
            <StatusFloorGrid status={STAFF_FLOOR} now={EVENING} className={styles.floor} />
          </div>
        </div>
      </figure>
    </div>
  );
}

export const SHARE_CARDS = {
  website: WebsiteCard,
  staff: StaffCard,
} as const;

export type ShareCardName = keyof typeof SHARE_CARDS;
