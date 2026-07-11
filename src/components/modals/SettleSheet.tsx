import { useState } from 'react';
import { BottomSheet, Button, Input } from '@/components/ui';
import { fmtCurrency, round2 } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import { settleSessionLog } from '@/lib/sessionActions';
import type { PaymentMethod, SessionLog } from '@/lib/schemas';
import styles from './EditBillingSheet.module.css';

interface SettleSheetProps {
  log: SessionLog;
  onClose: () => void;
}

/** Settles a pay-later bill: records the payment and writes the ledger row. */
export function SettleSheet({ log, onClose }: SettleSheetProps) {
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const [cash, setCash] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedCash = Number(cash);
  const onlineAmount = round2(log.bill - (parsedCash || 0));
  const mixedValid =
    payment !== 'mixed' ||
    (Number.isFinite(parsedCash) && parsedCash >= 0 && parsedCash <= log.bill);

  async function save() {
    if (!payment || !mixedValid) return;
    setBusy(true);
    setError(null);
    try {
      await settleSessionLog(log, {
        payment,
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
        <fieldset className={styles.payment}>
          <legend>Paid by</legend>
          {(['cash', 'card', 'online', 'mixed'] as const).map((p) => (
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
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={!payment || !mixedValid || busy}>
            {busy ? 'Settling…' : `Settle · ${fmtCurrency(log.bill)}`}
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
