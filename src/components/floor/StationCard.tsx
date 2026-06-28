import clsx from 'clsx';
import { useLiveTimer } from './useLiveTimer';
import { calcBill, fmtCurrency, fmtDuration, rateForStation } from '@/lib/billing';
import type { Session, Pricing } from '@/lib/schemas';
import type { StationDef } from '@/lib/stations';
import { StampCard, StampPill } from '@/components/ui';
import { BoardTableSvg, PoolTableSvg, Ps4RoomSvg } from './svg';
import styles from './StationCard.module.css';

interface StationCardProps {
  station: StationDef;
  session: Session | undefined;
  pricing: Pricing;
  onClick?: () => void;
  layout?: 'normal' | 'wide' | 'tall';
}

export function StationCard({ station, session, pricing, onClick, layout }: StationCardProps) {
  const resolvedLayout: 'normal' | 'wide' | 'tall' =
    layout ?? (station.type === 'ps4' ? 'tall' : 'normal');
  const occupied = session?.status === 'active';
  const stopped = session?.status === 'stopped';
  const idle = !session;

  const startMs = session?.startTime ? session.startTime.toMillis() : null;
  const liveElapsed = useLiveTimer(startMs, occupied);
  const elapsedSec = occupied ? liveElapsed : (session?.totalSec ?? 0);

  const rate = rateForStation(station.id, pricing);
  const liveBill = session ? calcBill(elapsedSec, rate, session.extras) : null;

  const accent = accentFor(station, occupied, stopped);

  return (
    <StampCard
      accent={accent}
      interactive
      padded={false}
      onClick={onClick}
      className={clsx(styles.card, styles[`layout-${resolvedLayout}`])}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onClick?.();
      }}
      aria-label={`${station.label}, ${statusLabel(session)}`}
    >
      <div className={styles.illustrationWrap}>{renderSvg(station, occupied)}</div>
      <div className={styles.frame} aria-hidden="true" />
      <div className={styles.body}>
        <div className={styles.headerRow}>
          <h3 className={styles.title}>{station.label}</h3>
          <StampPill
            tone={idle ? 'available' : stopped ? 'billing' : 'occupied'}
            monogram={idle ? 'A' : stopped ? 'B' : 'O'}
          >
            {idle ? 'Available' : stopped ? 'Billing' : 'Occupied'}
          </StampPill>
        </div>
        {session ? (
          <dl className={styles.meta}>
            <div className={styles.metaRow}>
              <dt>Guest</dt>
              <dd>{session.guestName}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt>Time</dt>
              <dd className={styles.numeric}>{fmtDuration(elapsedSec)}</dd>
            </div>
            <div className={styles.metaRow}>
              <dt>Bill</dt>
              <dd className={styles.numeric}>
                {liveBill ? fmtCurrency(liveBill.bill) : '—'}
                {liveBill?.minApplied ? <span className={styles.minTag}> min</span> : null}
              </dd>
            </div>
          </dl>
        ) : (
          <p className={styles.idleHint}>Tap to start a session.</p>
        )}
      </div>
    </StampCard>
  );
}

function renderSvg(station: StationDef, occupied: boolean) {
  if (station.type === 'pool') {
    return (
      <>
        <PoolTableSvg className={styles.svgVertical} occupied={occupied} orientation="vertical" />
        <PoolTableSvg
          className={styles.svgHorizontal}
          occupied={occupied}
          orientation="horizontal"
        />
      </>
    );
  }
  if (station.type === 'ps4') {
    return (
      <>
        <Ps4RoomSvg className={styles.svgVertical} occupied={occupied} orientation="vertical" />
        <Ps4RoomSvg className={styles.svgHorizontal} occupied={occupied} orientation="horizontal" />
      </>
    );
  }
  return <BoardTableSvg className="" occupied={occupied} />;
}

function accentFor(
  station: StationDef,
  occupied: boolean,
  stopped: boolean,
): 'paper' | 'red' | 'orange' | 'purple' | 'green' {
  if (occupied) return 'red';
  if (stopped) return 'orange';
  if (station.type === 'ps4') return 'purple';
  return 'paper';
}

function statusLabel(s: Session | undefined): string {
  if (!s) return 'available';
  return s.status === 'active' ? 'occupied' : 'billing';
}
