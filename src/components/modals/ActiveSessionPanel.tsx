import { useState } from 'react';
import { useLiveTimer } from '@/components/floor/useLiveTimer';
import { Button } from '@/components/ui';
import {
  fmtCurrency,
  fmtDuration,
  legTimeCharge,
  liveSessionCharge,
  priorLegsTotal,
  round2,
  skipMinimumFor,
} from '@/lib/billing';
import { requireStation } from '@/lib/stations';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import type { Session, StockItem } from '@/lib/schemas';
import type { StationDef } from '@/lib/stations';
import { ExtrasPanel } from './ExtrasPanel';
import styles from './ActiveSessionPanel.module.css';

export interface MoveTarget {
  station: StationDef;
  occupied: boolean;
}

interface ActiveSessionPanelProps {
  session: Session;
  /** Every table of this party, including `session` (single table = just it). */
  groupSessions: Session[];
  moveTargets: MoveTarget[];
  stockItems: StockItem[];
  onAddExtra: (item: { name: string; amount: number }) => Promise<void>;
  onAddStock: (item: StockItem) => Promise<void>;
  onRemoveExtra: (id: string) => Promise<void>;
  onStop: () => Promise<void>;
  /** Frees this table now — its charge and snacks ride on the party's bill. */
  onCloseTable: () => Promise<void>;
  onMove: (toStationId: string) => Promise<void>;
  onAddTable: (toStationId: string) => Promise<void>;
}

export function ActiveSessionPanel({
  session,
  groupSessions,
  moveTargets,
  stockItems,
  onAddExtra,
  onAddStock,
  onRemoveExtra,
  onStop,
  onCloseTable,
  onMove,
  onAddTable,
}: ActiveSessionPanelProps) {
  const startMs = session.startTime.toMillis();
  // Subtract any time the session spent paused so the pause isn't billed.
  const elapsed = Math.max(0, useLiveTimer(startMs, true) - (session.pausedSec ?? 0));
  const finalLeg = legTimeCharge(elapsed, session.rateSnapshot, skipMinimumFor(session));
  const prior = priorLegsTotal(session.priorLegs);
  // Same charge function as the floor card and Stop & bill.
  const { bill: liveBill } = liveSessionCharge(session, Date.now());

  // The timer hook re-renders every second, so Date.now() here stays fresh.
  const grouped = groupSessions.length > 1;
  const partyBill = grouped
    ? round2(groupSessions.reduce((acc, s) => acc + liveSessionCharge(s, Date.now()).bill, 0))
    : liveBill;

  const [picking, setPicking] = useState<'move' | 'add' | null>(null);
  const [busy, setBusy] = useState(false);
  const [pickError, setPickError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<'stop' | 'close' | null>(null);

  async function runAction(action: 'stop' | 'close') {
    if (pendingAction) return;
    setActionError(null);
    setPendingAction(action);
    try {
      if (action === 'stop') await onStop();
      else await onCloseTable();
    } catch (err) {
      setActionError(
        err instanceof Error
          ? describeFirestoreError(err.message)
          : 'Could not save the session. Please try again.',
      );
    } finally {
      setPendingAction(null);
    }
  }

  async function pick(toStationId: string) {
    setBusy(true);
    setPickError(null);
    try {
      if (picking === 'add') await onAddTable(toStationId);
      else await onMove(toStationId);
      setPicking(null);
    } catch (err) {
      setPickError(err instanceof Error ? err.message : 'Could not open that table.');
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

      {grouped ? (
        <p className={styles.priorNote}>
          One party across{' '}
          {groupSessions
            .map(
              (s) =>
                requireStation(s.stationId).shortLabel + (s.status === 'stopped' ? ' (done)' : ''),
            )
            .join(' + ')}{' '}
          — one combined bill from the last table.
        </p>
      ) : null}

      <div className={styles.billRow}>
        <span className={styles.label}>{grouped ? 'This table' : 'Live bill'}</span>
        <span className={styles.billValue}>
          {fmtCurrency(liveBill)}
          {finalLeg.minApplied ? <em className={styles.minTag}> min</em> : null}
        </span>
      </div>

      {grouped ? (
        <div className={styles.billRow}>
          <span className={styles.label}>Party total</span>
          <span className={styles.billValue}>{fmtCurrency(partyBill)}</span>
        </div>
      ) : null}

      <ExtrasPanel
        items={session.extrasItems}
        stockItems={stockItems}
        onAdd={onAddExtra}
        onAddStock={onAddStock}
        onRemove={onRemoveExtra}
      />

      {picking ? (
        <div className={styles.movePanel}>
          <p className={styles.moveTitle}>
            {picking === 'add' ? 'Add which table?' : 'Move to which table?'}
          </p>
          {moveTargets.every((t) => t.occupied) ? (
            <p className={styles.moveEmpty}>Every other table is busy right now.</p>
          ) : (
            <div className={styles.moveGrid}>
              {moveTargets.map(({ station: s, occupied }) => (
                <button
                  key={s.id}
                  type="button"
                  className={styles.moveOption}
                  onClick={() => void pick(s.id)}
                  disabled={busy || occupied}
                  title={occupied ? `${s.label} has a session running` : undefined}
                >
                  {s.label}
                  {occupied ? <span className={styles.moveBusy}> · busy</span> : null}
                </button>
              ))}
            </div>
          )}
          {pickError ? (
            <p className={styles.moveError} role="alert">
              {pickError}
            </p>
          ) : null}
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setPicking(null);
              setPickError(null);
            }}
            disabled={busy}
          >
            Cancel
          </Button>
        </div>
      ) : (
        <div className={styles.actions}>
          {!grouped ? (
            <Button
              variant="secondary"
              onClick={() => setPicking('move')}
              disabled={pendingAction !== null}
            >
              Move table
            </Button>
          ) : null}
          <Button
            variant="secondary"
            onClick={() => setPicking('add')}
            disabled={pendingAction !== null}
          >
            Add table
          </Button>
          {grouped &&
          groupSessions.some((s) => s.stationId !== session.stationId && s.status === 'active') ? (
            <Button
              variant="secondary"
              onClick={() => void runAction('close')}
              disabled={pendingAction !== null}
              title="Frees this table for other guests — its charge and snacks move onto the party's bill"
            >
              {pendingAction === 'close' ? 'Closing…' : 'Close this table'}
            </Button>
          ) : null}
          <Button
            variant="danger"
            onClick={() => void runAction('stop')}
            disabled={pendingAction !== null}
          >
            {pendingAction === 'stop' ? 'Stopping…' : grouped ? 'Stop all & bill' : 'Stop & bill'}
          </Button>
        </div>
      )}
      {actionError ? (
        <p className={styles.moveError} role="alert">
          {actionError}
        </p>
      ) : null}
    </div>
  );
}
