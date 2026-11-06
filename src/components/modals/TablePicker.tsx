import { Button } from '@/components/ui';
import type { StationDef } from '@/lib/stations';
import styles from './TablePicker.module.css';

export interface MoveTarget {
  station: StationDef;
  occupied: boolean;
}

interface TablePickerProps {
  title: string;
  targets: MoveTarget[];
  busy: boolean;
  error: string | null;
  onPick: (stationId: string) => void;
  onCancel: () => void;
}

/**
 * Grid of tables a guest can be sent to. Occupied tables stay listed but
 * disabled, so staff can see why a table isn't offered instead of it
 * silently missing.
 */
export function TablePicker({ title, targets, busy, error, onPick, onCancel }: TablePickerProps) {
  return (
    <div className={styles.panel}>
      <p className={styles.title}>{title}</p>
      {targets.every((t) => t.occupied) ? (
        <p className={styles.empty}>Every other table is busy right now.</p>
      ) : (
        <div className={styles.grid}>
          {targets.map(({ station: s, occupied }) => (
            <button
              key={s.id}
              type="button"
              className={styles.option}
              onClick={() => onPick(s.id)}
              disabled={busy || occupied}
              title={occupied ? `${s.label} has a session running` : undefined}
            >
              {s.label}
              {occupied ? <span className={styles.busy}> · busy</span> : null}
            </button>
          ))}
        </div>
      )}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <Button variant="ghost" size="sm" onClick={onCancel} disabled={busy}>
        Cancel
      </Button>
    </div>
  );
}
