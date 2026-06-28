import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { format } from 'date-fns';
import clsx from 'clsx';
import { StampPill } from '@/components/ui';
import { Logo, InstagramIcon } from '@/components/brand';
import { usePublicFloorStatus } from '@/hooks/usePublicFloorStatus';
import { getStation } from '@/lib/stations';
import { PublicStationCard } from '@/components/floor/PublicStationCard';
import { GamesShowcase } from '@/components/status/GamesShowcase';
import { WorldCupBanner } from '@/components/status/WorldCupBanner';
import { useGames } from '@/hooks/useGames';
import type { FloorStatus, PublicStationStatus, TableMode } from '@/lib/schemas';
import { VENUE_INSTAGRAM_HANDLE, VENUE_INSTAGRAM_URL } from '@/lib/venue';
import floorStyles from '@/components/floor/FloorPlan.module.css';
import styles from './StatusPage.module.css';

type Tab = 'home' | 'games';

export function StatusPage() {
  const { status, loading, error } = usePublicFloorStatus();
  const { games } = useGames();
  const [now, setNow] = useState(() => new Date());
  // The active tab lives in the URL (?tab=games) so links — e.g. "back" from a
  // game article — can land directly on the games view.
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: Tab = searchParams.get('tab') === 'games' ? 'games' : 'home';
  const setTab = (next: Tab) =>
    setSearchParams(next === 'games' ? { tab: 'games' } : {}, { replace: true });

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (loading) {
    return <div className={styles.empty}>Loading…</div>;
  }
  if (error || !status) {
    return <div className={styles.empty}>Floor status unavailable.</div>;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Logo size={44} />
        <div className={styles.headerRight}>
          <a
            className={styles.ig}
            href={VENUE_INSTAGRAM_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Instagram @${VENUE_INSTAGRAM_HANDLE}`}
          >
            <InstagramIcon size={18} />
            <span className={styles.igText}>@{VENUE_INSTAGRAM_HANDLE}</span>
          </a>
          <div className={styles.clock}>
            <p className={styles.time}>{format(now, 'h:mm a')}</p>
            <p className={styles.date}>{format(now, 'EEEE, d MMM')}</p>
          </div>
        </div>
      </header>

      <nav className={styles.nav} role="tablist" aria-label="Status sections">
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'home'}
          className={clsx(styles.navTab, tab === 'home' && styles.navTabActive)}
          onClick={() => setTab('home')}
        >
          Home
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'games'}
          className={clsx(styles.navTab, tab === 'games' && styles.navTabActive)}
          onClick={() => setTab('games')}
        >
          Games
        </button>
      </nav>

      {tab === 'home' ? <HomeTab status={status} now={now} /> : <GamesShowcase games={games} />}
    </div>
  );
}

function HomeTab({ status, now }: { status: FloorStatus; now: Date }) {
  if (!status.shopOpen) {
    return (
      <div className={styles.closedPanel}>
        <h1 className={styles.closedHeading}>We&apos;re closed right now.</h1>
        <p className={styles.closedLede}>Come back soon — the tables will be waiting.</p>
        <WorldCupBanner />
      </div>
    );
  }

  const nowMs = now.getTime();
  const statusById = new Map<string, PublicStationStatus>(
    status.stations.map((s) => [s.id, s.status]),
  );
  const sinceById = new Map<string, number | undefined>(
    status.stations.map((s) => [s.id, s.sinceMs]),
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
    occupied: visible.filter((s) => s.status === 'occupied').length,
    billing: visible.filter((s) => s.status === 'billing').length,
  };

  const card = (
    stationId: string,
    className: string | undefined,
    variant: 'auto' | 'full-board' = 'auto',
  ) => (
    <PublicStationCard
      station={getStation(stationId)!}
      status={statusById.get(stationId) ?? 'available'}
      sinceMs={sinceById.get(stationId)}
      nowMs={nowMs}
      variant={variant}
      className={className}
    />
  );

  return (
    <>
      <section className={styles.summary}>
        <StampPill tone="available">{summary.available} available</StampPill>
        <StampPill tone="occupied">{summary.occupied} occupied</StampPill>
        <StampPill tone="billing">{summary.billing} billing</StampPill>
      </section>

      <div
        className={clsx(
          styles.floorWrap,
          floorStyles.floor,
          mode === 'full' ? floorStyles.modeFull : floorStyles.modeSplit,
        )}
      >
        {mode === 'full' ? (
          card('board-large-full', floorStyles.b1Cell, 'full-board')
        ) : (
          <>
            {card('board-large-A', floorStyles.b1aCell)}
            {card('board-large-B', floorStyles.b1bCell)}
          </>
        )}

        {card('board-2', floorStyles.b2Cell)}
        {card('board-3', floorStyles.b3Cell)}
        {card('board-4', floorStyles.b4Cell)}

        {card('pool-1', floorStyles.p1Cell)}
        {card('pool-2', floorStyles.p2Cell)}
        {card('pool-3', floorStyles.p3Cell)}

        {card('ps4-1', floorStyles.ps4Cell)}

        <footer className={floorStyles.servicePoint} aria-label="Service point">
          Service point
        </footer>
      </div>

      <WorldCupBanner />
    </>
  );
}
