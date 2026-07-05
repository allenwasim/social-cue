import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { format } from 'date-fns';
import clsx from 'clsx';
import { StampPill } from '@/components/ui';
import { Logo, InstagramIcon } from '@/components/brand';
import { usePublicFloorStatus } from '@/hooks/usePublicFloorStatus';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { StatusFloorGrid } from '@/components/status/StatusFloorGrid';
import { GamesShowcase } from '@/components/status/GamesShowcase';
import { WorldCupBanner } from '@/components/status/WorldCupBanner';
import { useGames } from '@/hooks/useGames';
import { summarizeStations } from '@/lib/floorSummary';
import type { FloorStatus } from '@/lib/schemas';
import { VENUE_INSTAGRAM_HANDLE, VENUE_INSTAGRAM_URL } from '@/lib/venue';
import styles from './StatusPage.module.css';

type Tab = 'home' | 'games';

export function StatusPage() {
  useDocumentTitle('Live availability · The Social Cue');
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

  const summary = summarizeStations(status);

  return (
    <>
      <section className={styles.summary}>
        <StampPill tone="available">{summary.available} available</StampPill>
        <StampPill tone="occupied">{summary.occupied} occupied</StampPill>
        <StampPill tone="billing">{summary.billing} billing</StampPill>
      </section>

      <StatusFloorGrid status={status} now={now} className={styles.floorWrap} />

      <WorldCupBanner />
    </>
  );
}
