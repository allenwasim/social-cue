import clsx from 'clsx';
import { requireStation } from '@/lib/stations';
import { StatusStationCard } from './StatusStationCard';
import type { FloorStatus, PublicStationStatus } from '@/lib/schemas';
import styles from './StatusFloorGrid.module.css';

interface StatusFloorGridProps {
  status: FloorStatus;
  now: Date;
  className?: string | undefined;
}

/**
 * The guest-facing floor plan: every station as a StatusStationCard laid out
 * on the venue's real floor geometry. Shared by /status and the website's
 * live-availability section. The grid-area layout is a fork of the staff
 * FloorPlan.module.css so the public look can drift without touching the
 * admin floor.
 */
export function StatusFloorGrid({ status, now, className }: StatusFloorGridProps) {
  const nowMs = now.getTime();
  const statusById = new Map<string, PublicStationStatus>(
    status.stations.map((s) => [s.id, s.status]),
  );
  const sinceById = new Map<string, number | undefined>(
    status.stations.map((s) => [s.id, s.sinceMs]),
  );
  const mode = status.tableMode;

  const card = (
    stationId: string,
    cellClass: string | undefined,
    variant: 'auto' | 'full-board' = 'auto',
  ) => (
    <StatusStationCard
      station={requireStation(stationId)}
      status={statusById.get(stationId) ?? 'available'}
      sinceMs={sinceById.get(stationId)}
      nowMs={nowMs}
      variant={variant}
      className={cellClass}
    />
  );

  return (
    <div
      className={clsx(
        styles.floor,
        mode === 'full' ? styles.modeFull : styles.modeSplit,
        className,
      )}
    >
      {mode === 'full' ? (
        card('board-large-full', styles.b1Cell, 'full-board')
      ) : (
        <>
          {card('board-large-A', styles.b1aCell)}
          {card('board-large-B', styles.b1bCell)}
        </>
      )}

      {card('board-2', styles.b2Cell)}
      {card('board-3', styles.b3Cell)}
      {card('board-4', styles.b4Cell)}

      {card('pool-1', styles.p1Cell)}
      {card('pool-2', styles.p2Cell)}
      {card('pool-3', styles.p3Cell)}

      {card('ps4-1', styles.ps4Cell)}

      <footer className={styles.servicePoint} aria-label="Service point">
        Service point
      </footer>
    </div>
  );
}
