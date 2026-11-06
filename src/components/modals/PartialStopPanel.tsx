import { useState } from 'react';
import { Button } from '@/components/ui';
import { fmtCurrency, fmtDuration } from '@/lib/billing';
import { requireStation } from '@/lib/stations';
import type { Session } from '@/lib/schemas';
import styles from './PartialStopPanel.module.css';

interface PartialStopPanelProps {
  /** This table — already stopped, waiting for the rest of the party. */
  session: Session;
  groupSessions: Session[];
  onResume: () => Promise<void>;
  onClose: () => void;
}

/**
 * Shown when one table of a party has stopped while others are still playing.
 * The table's charge is banked; the whole party settles one combined bill
 * from whichever table stops last.
 */
export function PartialStopPanel({
  session,
  groupSessions,
  onResume,
  onClose,
}: PartialStopPanelProps) {
  const [busy, setBusy] = useState(false);
  const stillPlaying = groupSessions.filter((s) => s.status === 'active');

  async function resume() {
    setBusy(true);
    try {
      await onResume();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.panel}>
      <div className={styles.banked}>
        <p className={styles.bankedLabel}>
          {requireStation(session.stationId).label} paused · {fmtDuration(session.totalSec)}
        </p>
        <p className={styles.bankedValue}>{fmtCurrency(session.bill)}</p>
        <p className={styles.bankedNote}>Timer stopped · no time charges until resumed</p>
      </div>
      <p className={styles.note}>
        {stillPlaying.map((s) => requireStation(s.stationId).label).join(' and ')}{' '}
        {stillPlaying.length === 1 ? 'is' : 'are'} still playing — settle the whole bill from the
        last table when the party is done.
      </p>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={onClose} disabled={busy}>
          Close
        </Button>
        <Button variant="secondary" onClick={() => void resume()} disabled={busy}>
          {busy ? 'Resuming…' : 'Resume this table'}
        </Button>
      </div>
    </div>
  );
}
