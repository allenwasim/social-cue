import clsx from 'clsx';
import { fmtDuration } from '@/lib/billing';
import type { StationDef } from '@/lib/stations';
import type { PublicStationStatus } from '@/lib/schemas';
import stampEdge from '@/styles/stampEdge.module.css';
import { StationArt } from './art/StationArt';
import { StatusBadge } from './StatusBadge';
import styles from './StatusStationCard.module.css';

interface StatusStationCardProps {
  station: StationDef;
  status: PublicStationStatus;
  className?: string | undefined;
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
 * The guest-facing station card on the website's live floor: a postage stamp
 * with a status tag above a drawing of the table and its name underneath. A
 * free table stays plain paper; a table in use is tinted red and one being
 * billed yellow. The staff floor keeps its own StationCard and drawings.
 *
 * In the markup the name comes before the tag, so screen readers announce
 * "Pool 2, Occupied for 12:00"; CSS order puts the tag on top.
 */
export function StatusStationCard({
  station,
  status,
  className,
  sinceMs,
  nowMs,
}: StatusStationCardProps) {
  const elapsed =
    status === 'occupied' && sinceMs != null && nowMs != null
      ? fmtDuration(Math.max(0, Math.floor((nowMs - sinceMs) / 1000)))
      : null;

  return (
    <div className={clsx(styles.cell, className)}>
      <div className={clsx(stampEdge.stamp, styles.stamp, styles[status])}>
        <div className={styles.panel}>
          <StationArt station={station} inUse={status !== 'available'} />
        </div>
        <span className={styles.name}>{station.label}</span>
        <div className={styles.tagRow}>
          <StatusBadge status={status} className={styles.tag}>
            {LABEL[status]}
            {elapsed ? (
              <span className={styles.timer}>
                <span className={styles.visuallyHidden}>for </span>
                {elapsed}
              </span>
            ) : null}
          </StatusBadge>
        </div>
      </div>
    </div>
  );
}
