import clsx from 'clsx';
import { StampPill } from '@/components/ui';
import {
  BoardTableSvg,
  PoolTableSvg,
  Ps4RoomSvg,
  SplittableBoardSvg,
} from '@/components/floor/svg';
import { fmtDuration } from '@/lib/billing';
import type { StationDef } from '@/lib/stations';
import type { PublicStationStatus } from '@/lib/schemas';
import stampEdge from '@/styles/stampEdge.module.css';
import styles from './StatusStationCard.module.css';

interface StatusStationCardProps {
  station: StationDef;
  status: PublicStationStatus;
  className?: string | undefined;
  /** Force a specific SVG (used for the merged full-board card). */
  variant?: 'auto' | 'full-board';
  /** Epoch ms the occupant started; renders a live "for HH:MM" when present. */
  sinceMs?: number | undefined;
  nowMs?: number | undefined;
}

const LABEL: Record<PublicStationStatus, string> = {
  available: 'Available',
  occupied: 'Occupied',
  billing: 'Billing',
};

/**
 * The guest-facing station card on /status and the website's live-floor
 * section, styled as a perforated postage stamp from the brand lockup. The
 * staff floor keeps its own StationCard — this component owns all of its
 * chrome so the two can evolve independently.
 */
export function StatusStationCard({
  station,
  status,
  className,
  variant = 'auto',
  sinceMs,
  nowMs,
}: StatusStationCardProps) {
  const inUse = status !== 'available';
  const elapsedLabel =
    status === 'occupied' && sinceMs != null && nowMs != null
      ? fmtDuration(Math.max(0, Math.floor((nowMs - sinceMs) / 1000)))
      : null;
  const accent =
    status === 'occupied'
      ? 'red'
      : status === 'billing'
        ? 'orange'
        : station.type === 'ps4'
          ? 'purple'
          : 'paper';

  return (
    <div className={clsx(styles.card, styles[`accent-${accent}`], stampEdge.perforated, className)}>
      <div className={styles.illustrationWrap}>{renderSvg(station, inUse, variant)}</div>
      <div className={styles.frame} aria-hidden="true" />
      <div className={styles.body}>
        <span className={styles.title}>{station.label}</span>
        <StampPill tone={status}>
          {elapsedLabel ? `${LABEL[status]} · ${elapsedLabel}` : LABEL[status]}
        </StampPill>
      </div>
    </div>
  );
}

function renderSvg(station: StationDef, occupied: boolean, variant: 'auto' | 'full-board') {
  if (variant === 'full-board') {
    return <SplittableBoardSvg mode="full" leftOccupied={occupied} rightOccupied={occupied} />;
  }
  // Pool and PS4 ship two orientations — CSS toggles which one is visible
  // per breakpoint so the SVG matches the cell shape (horizontal on mobile,
  // vertical on desktop). Same pattern as the staff StationCard.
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
  return <BoardTableSvg occupied={occupied} />;
}
