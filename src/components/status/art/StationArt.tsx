import clsx from 'clsx';
import type { StationDef } from '@/lib/stations';
import { BoardTableArt, LongBoardTableArt } from './BoardTableArt';
import { PoolTableArt } from './PoolTableArt';
import { RoomArt } from './RoomArt';
import styles from './StationArt.module.css';

interface StationArtProps {
  station: StationDef;
  /** Occupied or billing: the drawing shows the table in play. */
  inUse: boolean;
  className?: string | undefined;
}

/**
 * The drawing for one station on the public floor. Every drawing comes in two
 * shapes and both are rendered; a container query shows the one that matches
 * the space the card actually has — tall cells on the desktop floor plan,
 * wide ones on phones and in the short board-game row.
 */
export function StationArt({ station, inUse, className }: StationArtProps) {
  return <div className={clsx(styles.canvas, className)}>{renderArt(station, inUse)}</div>;
}

function renderArt(station: StationDef, inUse: boolean) {
  if (station.type === 'pool') {
    return (
      <>
        <PoolTableArt inPlay={inUse} orientation="tall" className={styles.tall} />
        <PoolTableArt inPlay={inUse} orientation="wide" className={styles.wide} />
      </>
    );
  }
  if (station.type === 'ps4') {
    return (
      <>
        <RoomArt inUse={inUse} orientation="tall" className={styles.tall} />
        <RoomArt inUse={inUse} orientation="wide" className={styles.wide} />
      </>
    );
  }
  if (station.largeRole === 'full') {
    return (
      <>
        <LongBoardTableArt inPlay={inUse} orientation="tall" className={styles.tall} />
        <LongBoardTableArt inPlay={inUse} orientation="wide" className={styles.wide} />
      </>
    );
  }
  return (
    <>
      <BoardTableArt inPlay={inUse} orientation="square" className={styles.tall} />
      <BoardTableArt inPlay={inUse} orientation="wide" className={styles.wide} />
    </>
  );
}
