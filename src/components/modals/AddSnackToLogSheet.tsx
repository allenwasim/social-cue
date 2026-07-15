import { useState } from 'react';
import { BottomSheet, Button } from '@/components/ui';
import { consolidateExtras, fmtCurrency } from '@/lib/billing';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import { addStockExtraToLog } from '@/lib/stockActions';
import type { SessionLog, StockItem } from '@/lib/schemas';
import { SnackPicker } from './SnackPicker';
import styles from './AddSnackToLogSheet.module.css';

interface AddSnackToLogSheetProps {
  /** The live row from the log subscription — bill updates as snacks land. */
  log: SessionLog;
  stockItems: StockItem[];
  onClose: () => void;
}

/**
 * Adds snacks to a pay-later bill after its tables were freed: the unit
 * leaves the shelf now and the owed amount grows; settling later books the
 * whole bill. Removal, if ever needed, goes through the stock history
 * (delete ripples the earning back out).
 */
export function AddSnackToLogSheet({ log, stockItems, onClose }: AddSnackToLogSheetProps) {
  const [error, setError] = useState<string | null>(null);

  async function add(item: StockItem) {
    setError(null);
    try {
      await addStockExtraToLog(log, item);
    } catch (err) {
      setError(
        err instanceof Error ? describeFirestoreError(err.message) : 'Could not add the snack.',
      );
    }
  }

  return (
    <BottomSheet open onClose={onClose} title={`Add snacks · ${log.guestName}`}>
      <div className={styles.body}>
        <p className={styles.owed}>
          Owed so far: <strong>{fmtCurrency(log.bill)}</strong>
        </p>
        <SnackPicker stockItems={stockItems} onPick={add} searchLabel="Snacks" />
        {log.extrasItems.length > 0 ? (
          <ul className={styles.list}>
            {consolidateExtras(log.extrasItems).map((item, i) => (
              <li key={i} className={styles.row}>
                <span>
                  {item.name}
                  {item.qty > 1 ? ` × ${item.qty}` : ''}
                </span>
                <span className={styles.amount}>{fmtCurrency(item.amount)}</span>
              </li>
            ))}
          </ul>
        ) : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <div className={styles.actions}>
          <Button onClick={onClose}>Done</Button>
        </div>
      </div>
    </BottomSheet>
  );
}
