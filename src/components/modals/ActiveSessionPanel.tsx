import { useState } from 'react';
import { useLiveTimer } from '@/components/floor/useLiveTimer';
import { Button } from '@/components/ui';
import { fmtCurrency, fmtDuration, legTimeCharge, priorLegsTotal, round2 } from '@/lib/billing';
import type { Session, StockItem } from '@/lib/schemas';
import type { StationDef } from '@/lib/stations';
import { ExtrasPanel } from './ExtrasPanel';
import styles from './ActiveSessionPanel.module.css';

interface ActiveSessionPanelProps {
  session: Session;
  moveTargets: StationDef[];
  stockItems: StockItem[];
  onAddExtra: (item: { name: string; amount: number }) => Promise<void>;
  onAddStock: (item: StockItem) => Promise<void>;
  onRemoveExtra: (id: string) => Promise<void>;
  onStop: () => Promise<void>;
  onMove: (toStationId: string) => Promise<void>;
}

export function ActiveSessionPanel({
  session,
  moveTargets,
  stockItems,
  onAddExtra,
  onAddStock,
  onRemoveExtra,
  onStop,
  onMove,
}: ActiveSessionPanelProps) {
  const startMs = session.startTime.toMillis();
  // Subtract any time the session spent paused so the pause isn't billed.
  const elapsed = Math.max(0, useLiveTimer(startMs, true) - (session.pausedSec ?? 0));
  const hasPrior = session.priorLegs.length > 0;
  const finalLeg = legTimeCharge(elapsed, session.rateSnapshot, hasPrior);
  const prior = priorLegsTotal(session.priorLegs);
  const liveBill = round2(prior + finalLeg.sessionBill + session.extras);

  const [moving, setMoving] = useState(false);
  const [busy, setBusy] = useState(false);

  async function move(toStationId: string) {
    setBusy(true);
    try {
      await onMove(toStationId);
      setMoving(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.panel}>
      <header className={styles.header}>
        <div>
          <p className={styles.label}>Guest</p>
          <p className={styles.guestName}>{session.guestName}</p>
        </div>
        <div className={styles.timerWrap}>
          <p className={styles.label}>Elapsed here</p>
          <p className={styles.timer}>{fmtDuration(elapsed)}</p>
        </div>
      </header>

      {session.priorLegs.length > 0 ? (
        <p className={styles.priorNote}>
          Carried from {session.priorLegs.length} earlier table
          {session.priorLegs.length === 1 ? '' : 's'}: {fmtCurrency(prior)}
        </p>
      ) : null}

      <div className={styles.billRow}>
        <span className={styles.label}>Live bill</span>
        <span className={styles.billValue}>
          {fmtCurrency(liveBill)}
          {finalLeg.minApplied ? <em className={styles.minTag}> min</em> : null}
        </span>
      </div>

      <ExtrasPanel
        items={session.extrasItems}
        stockItems={stockItems}
        onAdd={onAddExtra}
        onAddStock={onAddStock}
        onRemove={onRemoveExtra}
      />

      {moving ? (
        <div className={styles.movePanel}>
          <p className={styles.moveTitle}>Move to which table?</p>
          {moveTargets.length === 0 ? (
            <p className={styles.moveEmpty}>No other tables are free right now.</p>
          ) : (
            <div className={styles.moveGrid}>
              {moveTargets.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  className={styles.moveOption}
                  onClick={() => void move(s.id)}
                  disabled={busy}
                >
                  {s.label}
                </button>
              ))}
            </div>
          )}
          <Button variant="ghost" size="sm" onClick={() => setMoving(false)} disabled={busy}>
            Cancel
          </Button>
        </div>
      ) : (
        <div className={styles.actions}>
          <Button variant="secondary" onClick={() => setMoving(true)}>
            Move table
          </Button>
          <Button variant="danger" onClick={() => void onStop()}>
            Stop &amp; bill
          </Button>
        </div>
      )}
    </div>
  );
}
