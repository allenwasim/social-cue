import clsx from 'clsx';
import { StationCard } from './StationCard';
import { SplittableBoardCard } from './SplittableBoardCard';
import { getStation } from '@/lib/stations';
import type { Pricing, Session, TableMode } from '@/lib/schemas';
import styles from './FloorPlan.module.css';

interface FloorPlanProps {
  pricing: Pricing;
  sessions: Map<string, Session>;
  tableMode: TableMode;
  onOpenStation: (stationId: string) => void;
}

export function FloorPlan({ pricing, sessions, tableMode, onOpenStation }: FloorPlanProps) {
  const board2 = getStation('board-2')!;
  const board3 = getStation('board-3')!;
  const board4 = getStation('board-4')!;
  const pool1 = getStation('pool-1')!;
  const pool2 = getStation('pool-2')!;
  const pool3 = getStation('pool-3')!;
  const ps4 = getStation('ps4-1')!;
  const board1A = getStation('board-large-A')!;
  const board1B = getStation('board-large-B')!;

  const isSplit = tableMode === 'split';

  return (
    <div className={clsx(styles.floor, isSplit ? styles.modeSplit : styles.modeFull)}>
      {isSplit ? (
        <>
          <div className={styles.b1aCell}>
            <StationCard
              station={board1A}
              session={sessions.get(board1A.id)}
              pricing={pricing}
              onClick={() => onOpenStation(board1A.id)}
            />
          </div>
          <div className={styles.b1bCell}>
            <StationCard
              station={board1B}
              session={sessions.get(board1B.id)}
              pricing={pricing}
              onClick={() => onOpenStation(board1B.id)}
            />
          </div>
        </>
      ) : (
        <div className={styles.b1Cell}>
          <SplittableBoardCard
            mode={tableMode}
            sessions={sessions}
            pricing={pricing}
            onOpenStation={onOpenStation}
          />
        </div>
      )}

      <div className={styles.b2Cell}>
        <StationCard
          station={board2}
          session={sessions.get(board2.id)}
          pricing={pricing}
          onClick={() => onOpenStation(board2.id)}
        />
      </div>
      <div className={styles.b3Cell}>
        <StationCard
          station={board3}
          session={sessions.get(board3.id)}
          pricing={pricing}
          onClick={() => onOpenStation(board3.id)}
        />
      </div>
      <div className={styles.b4Cell}>
        <StationCard
          station={board4}
          session={sessions.get(board4.id)}
          pricing={pricing}
          onClick={() => onOpenStation(board4.id)}
        />
      </div>

      <div className={styles.p1Cell}>
        <StationCard
          station={pool1}
          session={sessions.get(pool1.id)}
          pricing={pricing}
          onClick={() => onOpenStation(pool1.id)}
        />
      </div>
      <div className={styles.p2Cell}>
        <StationCard
          station={pool2}
          session={sessions.get(pool2.id)}
          pricing={pricing}
          onClick={() => onOpenStation(pool2.id)}
        />
      </div>
      <div className={styles.p3Cell}>
        <StationCard
          station={pool3}
          session={sessions.get(pool3.id)}
          pricing={pricing}
          onClick={() => onOpenStation(pool3.id)}
        />
      </div>

      <div className={styles.ps4Cell} aria-label="Private room">
        <StationCard
          station={ps4}
          session={sessions.get(ps4.id)}
          pricing={pricing}
          onClick={() => onOpenStation(ps4.id)}
        />
      </div>

      <footer className={styles.servicePoint} aria-label="Service point">
        Service point
      </footer>
    </div>
  );
}
