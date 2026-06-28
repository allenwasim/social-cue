import { useState } from 'react';
import { BottomSheet, Button, Input } from '@/components/ui';
import { fmtCurrency } from '@/lib/billing';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import styles from './EditAmountSheet.module.css';

interface EditAmountSheetProps {
  open: boolean;
  title: string;
  currentAmount: number;
  /** Short line under the input explaining what else will change. */
  cascadeNote?: string | undefined;
  onSave: (amount: number) => Promise<void>;
  onClose: () => void;
}

export function EditAmountSheet({
  open,
  title,
  currentAmount,
  cascadeNote,
  onSave,
  onClose,
}: EditAmountSheetProps) {
  const [value, setValue] = useState(String(currentAmount));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = Number(value);
  const valid = Number.isFinite(parsed) && parsed >= 0;
  const changed = valid && parsed !== currentAmount;

  async function save() {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await onSave(parsed);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? describeFirestoreError(err.message) : 'Could not save the amount.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open={open} onClose={onClose} title={title}>
      <div className={styles.form}>
        <p className={styles.current}>
          Current: <strong>{fmtCurrency(currentAmount)}</strong>
        </p>
        <Input
          label="New amount (₹)"
          value={value}
          inputMode="decimal"
          autoFocus
          onChange={(e) => setValue(e.target.value)}
          error={valid ? undefined : 'Enter a non-negative number'}
        />
        {cascadeNote ? <p className={styles.note}>{cascadeNote}</p> : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <div className={styles.actions}>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={!valid || !changed || busy}>
            {busy ? 'Saving…' : `Save · ${fmtCurrency(valid ? parsed : 0)}`}
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
