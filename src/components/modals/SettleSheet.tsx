import { useState } from 'react';
import { BottomSheet, Button, Input } from '@/components/ui';
import { usePricing } from '@/hooks/usePricing';
import { useSessions } from '@/hooks/useSessions';
import { useTableMode } from '@/hooks/useTableMode';
import { fmtCurrency, round2 } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import { continuePendingSession, settleSessionLog } from '@/lib/sessionActions';
import { visibleStations } from '@/lib/stations';
import type { PaymentMethod, SessionLog } from '@/lib/schemas';
import { TablePicker } from './TablePicker';
import styles from './EditBillingSheet.module.css';

interface SettleSheetProps {
  log: SessionLog;
  onClose: () => void;
  /** The guest kept playing instead: their bill now rides on this table. */
  onContinued: (stationId: string) => void;
}

/**
 * Settles a pay-later bill — records the payment, optionally for a different
 * amount than was owed, and writes the ledger row — or puts the guest back on
 * a table with the bill carried, to settle once at checkout.
 */
export function SettleSheet({ log, onClose, onContinued }: SettleSheetProps) {
  const [amount, setAmount] = useState(String(log.bill));
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const [cash, setCash] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [continuing, setContinuing] = useState(false);

  const parsedAmount = Number(amount);
  const amountValid = amount.trim() !== '' && Number.isFinite(parsedAmount) && parsedAmount >= 0;
  const settleAmount = amountValid ? round2(parsedAmount) : 0;
  const parsedCash = Number(cash);
  const onlineAmount = round2(settleAmount - (parsedCash || 0));
  const mixedValid =
    payment !== 'mixed' ||
    (Number.isFinite(parsedCash) && parsedCash >= 0 && parsedCash <= settleAmount);

  async function save() {
    if (!payment || !amountValid || !mixedValid) return;
    setBusy(true);
    setError(null);
    try {
      await settleSessionLog(log, {
        payment,
        amount: settleAmount,
        ...(payment === 'mixed' ? { cashAmount: round2(parsedCash || 0), onlineAmount } : {}),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? describeFirestoreError(err.message) : 'Could not settle the bill.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open onClose={onClose} title={`Settle · ${log.guestName}`}>
      <div className={styles.form}>
        <p className={styles.current}>
          Owed: <strong>{fmtCurrency(log.bill)}</strong>
        </p>
        <Input
          label="Amount paid (₹)"
          value={amount}
          inputMode="decimal"
          onChange={(e) => setAmount(e.target.value)}
          error={amountValid ? undefined : 'Enter an amount of ₹0 or more'}
          hint={
            amountValid && settleAmount !== log.bill
              ? `Replaces the ${fmtCurrency(log.bill)} bill`
              : undefined
          }
        />
        <fieldset className={styles.payment}>
          <legend>Paid by</legend>
          {(['cash', 'online', 'mixed'] as const).map((p) => (
            <button
              key={p}
              type="button"
              className={`${styles.payOption} ${payment === p ? styles.payOptionActive : ''}`}
              onClick={() => setPayment(p)}
              aria-pressed={payment === p}
            >
              {labelPayment(p)}
            </button>
          ))}
        </fieldset>
        {payment === 'mixed' ? (
          <div className={styles.mixedRow}>
            <Input
              label="Cash (₹)"
              value={cash}
              inputMode="decimal"
              onChange={(e) => setCash(e.target.value)}
              error={mixedValid ? undefined : 'Cash must be between 0 and the total'}
            />
            <Input label="Online (₹)" value={mixedValid ? String(onlineAmount) : '—'} readOnly />
          </div>
        ) : null}
        <p className={styles.note}>
          Marks the bill as paid and writes the income entry to accounts on the session&apos;s day.
        </p>
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <div className={styles.actions}>
          <Button variant="ghost" onClick={onClose} disabled={busy || continuing}>
            Cancel
          </Button>
          <Button
            onClick={() => void save()}
            disabled={!payment || !amountValid || !mixedValid || busy || continuing}
          >
            {busy ? 'Settling…' : `Settle · ${fmtCurrency(settleAmount)}`}
          </Button>
        </div>

        <div className={styles.section}>
          {continuing ? (
            <ContinuePicker
              log={log}
              onContinued={onContinued}
              onCancel={() => setContinuing(false)}
            />
          ) : (
            <>
              <p className={styles.note}>
                Not leaving yet? Start a new session on another table — the {fmtCurrency(log.bill)}{' '}
                owed carries over and is billed once at checkout.
              </p>
              <Button variant="secondary" onClick={() => setContinuing(true)} disabled={busy}>
                Continue on a table
              </Button>
            </>
          )}
        </div>
      </div>
    </BottomSheet>
  );
}

interface ContinuePickerProps {
  log: SessionLog;
  onContinued: (stationId: string) => void;
  onCancel: () => void;
}

/** Mounted only once staff choose to continue, so settling alone holds no floor listeners. */
function ContinuePicker({ log, onContinued, onCancel }: ContinuePickerProps) {
  const { sessions } = useSessions();
  const { mode } = useTableMode();
  const pricing = usePricing();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const targets = visibleStations(mode).map((station) => ({
    station,
    occupied: sessions.has(station.id),
  }));

  async function pick(stationId: string) {
    setBusy(true);
    setError(null);
    try {
      await continuePendingSession({ log, toStationId: stationId, pricing });
      onContinued(stationId);
    } catch (err) {
      setError(
        err instanceof Error
          ? describeFirestoreError(err.message)
          : 'Could not start the session on that table.',
      );
      setBusy(false);
    }
  }

  return (
    <TablePicker
      title="Continue on which table?"
      targets={targets}
      busy={busy}
      error={error}
      onPick={(id) => void pick(id)}
      onCancel={onCancel}
    />
  );
}
