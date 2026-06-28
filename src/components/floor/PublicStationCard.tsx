import clsx from 'clsx';
import { StampCard, StampPill } from '@/components/ui';
import { BoardTableSvg, PoolTableSvg, Ps4RoomSvg, SplittableBoardSvg } from './svg';
import { fmtDuration } from '@/lib/billing';
import type { StationDef } from '@/lib/stations';
import type { PublicStationStatus } from '@/lib/schemas';
import stationStyles from './StationCard.module.css';

interface PublicStationCardProps {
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

const PILL_TONE: Record<PublicStationStatus, 'available' | 'occupied' | 'billing'> = {
  available: 'available',
  occupied: 'occupied',
  billing: 'billing',
};

export function PublicStationCard({
  station,
  status,
  className,
  variant = 'auto',
  sinceMs,
  nowMs,
}: PublicStationCardProps) {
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
    <StampCard
      accent={accent}
      padded={false}
      className={clsx(stationStyles.card, stationStyles[`variant-${station.type}`], className)}
    >
      <div className={stationStyles.fill}>
        <div className={stationStyles.illustrationWrap}>{renderSvg(station, inUse, variant)}</div>
        <div className={stationStyles.frame} aria-hidden="true" />
        <div className={stationStyles.body}>
          <div className={stationStyles.headerRow}>
            <span className={stationStyles.title}>{station.label}</span>
            <StampPill tone={PILL_TONE[status]}>
              {elapsedLabel ? `${LABEL[status]} · ${elapsedLabel}` : LABEL[status]}
            </StampPill>
          </div>
        </div>
      </div>
    </StampCard>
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
        <PoolTableSvg
          className={stationStyles.svgVertical}
          occupied={occupied}
          orientation="vertical"
        />
        <PoolTableSvg
          className={stationStyles.svgHorizontal}
          occupied={occupied}
          orientation="horizontal"
        />
      </>
    );
  }
  if (station.type === 'ps4') {
    return (
      <>
        <Ps4RoomSvg
          className={stationStyles.svgVertical}
          occupied={occupied}
          orientation="vertical"
        />
        <Ps4RoomSvg
          className={stationStyles.svgHorizontal}
          occupied={occupied}
          orientation="horizontal"
        />
      </>
    );
  }
  return <BoardTableSvg occupied={occupied} />;
}
