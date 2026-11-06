import { useState } from 'react';
import { BottomSheet, Button, Input } from '@/components/ui';
import { fmtCurrency, round2 } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import type { PaymentMethod } from '@/lib/schemas';
import type { SessionLogBillingPatch } from '@/lib/sessionActions';
import styles from './EditBillingSheet.module.css';

interface EditBillingSheetProps {
  title: string;
  currentAmount: number;
  currentPayment: PaymentMethod;
  pending?: boolean;
  currentCash?: number | undefined;
  onSave: (patch: SessionLogBillingPatch) => Promise<void>;
  onClose: () => void;
}

/** Admin correction of a logged bill: amount and/or payment method. */
export function EditBillingSheet({
  title,
  currentAmount,
  currentPayment,
  currentCash,
  pending = false,
  onSave,
  onClose,
}: EditBillingSheetProps) {
  const [value, setValue] = useState(String(currentAmount));
  const [payment, setPayment] = useState<PaymentMethod>(
    currentPayment === 'card' ? 'online' : currentPayment,
  );
  const [cash, setCash] = useState(currentCash != null ? String(currentCash) : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = Number(value);
  const valid = Number.isFinite(parsed) && parsed >= 0;
  const parsedCash = Number(cash);
  const onlineAmount = round2((parsed || 0) - (parsedCash || 0));
  const mixedValid =
    payment !== 'mixed' ||
    (valid && Number.isFinite(parsedCash) && parsedCash >= 0 && parsedCash <= parsed);
  const changed = parsed !== currentAmount || payment !== currentPayment || payment === 'mixed';

  async function save() {
    if (!valid || !mixedValid) return;
    setBusy(true);
    setError(null);
    try {
      await onSave({
        bill: parsed,
        payment,
        ...(payment === 'mixed' ? { cashAmount: round2(parsedCash || 0), onlineAmount } : {}),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? describeFirestoreError(err.message) : 'Could not save the change.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open onClose={onClose} title={title}>
      <div className={styles.form}>
        <p className={styles.current}>
          Current: <strong>{fmtCurrency(currentAmount)}</strong> ·{' '}
          {pending ? 'Pay later' : labelPayment(currentPayment)}
        </p>
        <Input
          label="Amount (₹)"
          value={value}
          inputMode="decimal"
          autoFocus
          onChange={(e) => setValue(e.target.value)}
          error={valid ? undefined : 'Enter a non-negative number'}
        />
        <fieldset className={styles.payment} hidden={pending}>
          <legend>Payment</legend>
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
        {!pending && payment === 'mixed' ? (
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
          {pending
            ? 'This bill stays unpaid. Use Settle to record payment.'
            : 'The matching income entry in accounts is updated to the same amount and payment.'}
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
          <Button onClick={() => void save()} disabled={!valid || !mixedValid || !changed || busy}>
            {busy ? 'Saving…' : `Save · ${fmtCurrency(valid ? parsed : 0)}`}
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
