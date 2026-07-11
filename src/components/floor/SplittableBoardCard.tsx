import { StampCard, StampPill } from '@/components/ui';
import { SplittableBoardSvg } from './svg';
import { StationCard } from './StationCard';
import { useLiveTimer } from './useLiveTimer';
import { fmtCurrency, fmtDuration, liveSessionCharge } from '@/lib/billing';
import { getStation } from '@/lib/stations';
import type { Pricing, Session, TableMode } from '@/lib/schemas';
import styles from './SplittableBoardCard.module.css';

interface SplittableBoardCardProps {
  mode: TableMode;
  sessions: Map<string, Session>;
  pricing: Pricing;
  onOpenStation: (stationId: string) => void;
}

export function SplittableBoardCard({
  mode,
  sessions,
  pricing,
  onOpenStation,
}: SplittableBoardCardProps) {
  const fullSession = sessions.get('board-large-full');
  const occupied = fullSession?.status === 'active';
  const stopped = fullSession?.status === 'stopped';
  const startMs = fullSession?.startTime ? fullSession.startTime.toMillis() : null;
  const liveElapsed = useLiveTimer(startMs, occupied);

  if (mode === 'split') {
    return (
      <div className={styles.splitWrap}>
        <StationCard
          station={getStation('board-large-A')!}
          session={sessions.get('board-large-A')}
          pricing={pricing}
          onClick={() => onOpenStation('board-large-A')}
        />
        <StationCard
          station={getStation('board-large-B')!}
          session={sessions.get('board-large-B')}
          pricing={pricing}
          onClick={() => onOpenStation('board-large-B')}
        />
      </div>
    );
  }

  const station = getStation('board-large-full')!;
  const idle = !fullSession;
  const elapsedSec = occupied
    ? Math.max(0, liveElapsed - (fullSession?.pausedSec ?? 0))
    : (fullSession?.totalSec ?? 0);
  // Same charge function as every other bill display — one number everywhere.
  const liveBill = fullSession ? liveSessionCharge(fullSession, Date.now()) : null;
  const accent: 'paper' | 'red' | 'orange' = occupied ? 'red' : stopped ? 'orange' : 'paper';

  return (
    <StampCard
      accent={accent}
      interactive
      padded={false}
      className={styles.card}
      onClick={() => onOpenStation(station.id)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onOpenStation(station.id);
      }}
      aria-label={`Board 1 (full), ${idle ? 'available' : stopped ? 'billing' : 'occupied'}`}
    >
      <div className={styles.frame} aria-hidden="true" />
      <div className={styles.illustrationWrap}>
        <SplittableBoardSvg
          mode="full"
          orientation="vertical"
          leftOccupied={occupied}
          className={styles.svgVertical}
        />
        <SplittableBoardSvg
          mode="full"
          orientation="horizontal"
          leftOccupied={occupied}
          className={styles.svgHorizontal}
        />
      </div>
      <div className={styles.body}>
        <div className={styles.headerRow}>
          <h3 className={styles.title}>Board 1 · Full</h3>
          <StampPill
            tone={idle ? 'available' : stopped ? 'billing' : 'occupied'}
            monogram={idle ? 'A' : stopped ? 'B' : 'O'}
          >
            {idle ? 'Available' : stopped ? 'Billing' : 'Occupied'}
          </StampPill>
        </div>
        {fullSession ? (
          <dl className={styles.meta}>
            <div className={styles.metaRow}>
              <dt>Guest</dt>
              <dd>{fullSession.guestName}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt>Time</dt>
              <dd className={styles.numeric}>{fmtDuration(elapsedSec)}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt>Bill</dt>
              <dd className={styles.numeric}>{liveBill ? fmtCurrency(liveBill.bill) : '—'}</dd>
            </div>
          </dl>
        ) : (
          <p className={styles.idleHint}>
            Tap to start. <strong>Full mode</strong>: 2× board rate.
          </p>
        )}
      </div>
    </StampCard>
  );
}
