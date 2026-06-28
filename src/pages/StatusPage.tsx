import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import clsx from 'clsx';
import { StampPill } from '@/components/ui';
import { Logo } from '@/components/brand';
import { usePublicFloorStatus } from '@/hooks/usePublicFloorStatus';
import { getStation } from '@/lib/stations';
import { PublicStationCard } from '@/components/floor/PublicStationCard';
import type { PublicStationStatus, TableMode } from '@/lib/schemas';
import floorStyles from '@/components/floor/FloorPlan.module.css';
import styles from './StatusPage.module.css';

export function StatusPage() {
  const { status, loading, error } = usePublicFloorStatus();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (loading) {
    return <div className={styles.empty}>Loading…</div>;
  }
  if (error || !status) {
    return <div className={styles.empty}>Floor status unavailable.</div>;
  }

  const statusById = new Map<string, PublicStationStatus>(
    status.stations.map((s) => [s.id, s.status]),
  );
  const mode: TableMode = status.tableMode;

  const visible = status.stations.filter((s) => {
    const st = getStation(s.id);
    if (!st?.isLarge) return true;
    if (mode === 'full') return st.largeRole === 'full';
    return st.largeRole === 'A' || st.largeRole === 'B';
  });

  const summary = {
    available: visible.filter((s) => s.status === 'available').length,
    booked: visible.filter((s) => s.status === 'occupied').length,
    billing: visible.filter((s) => s.status === 'billing').length,
  };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo size={48} />
        <div className={styles.clock}>
          <p className={styles.time}>{format(now, 'h:mm a')}</p>
          <p className={styles.date}>{format(now, 'EEEE, d MMM')}</p>
        </div>
      </header>

      <section className={styles.summary}>
        <StampPill tone="available">{summary.available} available</StampPill>
        <StampPill tone="occupied">{summary.booked} booked</StampPill>
        <StampPill tone="billing">{summary.billing} billing</StampPill>
      </section>

      <div
        className={clsx(
          floorStyles.floor,
          mode === 'full' ? floorStyles.modeFull : floorStyles.modeSplit,
        )}
      >
        {mode === 'full' ? (
          <PublicStationCard
            station={getStation('board-large-full')!}
            status={statusById.get('board-large-full') ?? 'available'}
            variant="full-board"
            className={floorStyles.b1Cell}
          />
        ) : (
          <>
            <PublicStationCard
              station={getStation('board-large-A')!}
              status={statusById.get('board-large-A') ?? 'available'}
              className={floorStyles.b1aCell}
            />
            <PublicStationCard
              station={getStation('board-large-B')!}
              status={statusById.get('board-large-B') ?? 'available'}
              className={floorStyles.b1bCell}
            />
          </>
        )}

        <PublicStationCard
          station={getStation('board-2')!}
          status={statusById.get('board-2') ?? 'available'}
          className={floorStyles.b2Cell}
        />
        <PublicStationCard
          station={getStation('board-3')!}
          status={statusById.get('board-3') ?? 'available'}
          className={floorStyles.b3Cell}
        />
        <PublicStationCard
          station={getStation('board-4')!}
          status={statusById.get('board-4') ?? 'available'}
          className={floorStyles.b4Cell}
        />

        <PublicStationCard
          station={getStation('pool-1')!}
          status={statusById.get('pool-1') ?? 'available'}
          className={floorStyles.p1Cell}
        />
        <PublicStationCard
          station={getStation('pool-2')!}
          status={statusById.get('pool-2') ?? 'available'}
          className={floorStyles.p2Cell}
        />
        <PublicStationCard
          station={getStation('pool-3')!}
          status={statusById.get('pool-3') ?? 'available'}
          className={floorStyles.p3Cell}
        />

        <PublicStationCard
          station={getStation('ps4-1')!}
          status={statusById.get('ps4-1') ?? 'available'}
          className={floorStyles.ps4Cell}
        />

        <footer className={floorStyles.servicePoint} aria-label="Service point">
          Service point
        </footer>
      </div>
    </div>
  );
}
