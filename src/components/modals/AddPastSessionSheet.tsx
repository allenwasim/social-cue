import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { BottomSheet, Button, Input } from '@/components/ui';
import { useGuests } from '@/hooks/useGuests';
import { usePricing } from '@/hooks/usePricing';
import { ROLLOVER_HOUR } from '@/lib/businessDay';
import { rateForStation } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import { addManualSessionLog } from '@/lib/sessionActions';
import { ALL_STATIONS } from '@/lib/stations';
import type { PaymentMethod } from '@/lib/schemas';
import styles from './AddPastSessionSheet.module.css';

interface AddPastSessionSheetProps {
  onAdded: () => void;
  onClose: () => void;
}

/**
 * Resolves a clock time typed against a business night into a real moment.
 * The venue's day runs to the {@link ROLLOVER_HOUR} rollover, so "2:30 am on
 * the night of the 25th" is actually 2:30 am on the 26th — entering the night
 * is how staff think about it, and it keeps the entry on the day it belongs to.
 */
function resolveMoment(night: string, time: string): Date | null {
  if (!night || !time) return null;
  const at = new Date(`${night}T${time}`);
  if (Number.isNaN(at.getTime())) return null;
  if (at.getHours() < ROLLOVER_HOUR) at.setDate(at.getDate() + 1);
  return at;
}

/**
 * Logs a session the floor never recorded — a table staff forgot to start, or
 * one played while the app was unavailable. Everything checkout would derive
 * is entered by hand; the business day comes from the night you pick.
 */
export function AddPastSessionSheet({ onAdded, onClose }: AddPastSessionSheetProps) {
  const { guests } = useGuests();
  const pricing = usePricing();

  const [name, setName] = useState('');
  const [stationId, setStationId] = useState('ps4-1');
  const [night, setNight] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState<PaymentMethod | 'later'>('cash');
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startAt = useMemo(() => resolveMoment(night, start), [night, start]);
  const endAt = useMemo(() => {
    const at = resolveMoment(night, end);
    if (!at || !startAt) return at;
    // A session that wraps past the rollover still ends after it started.
    return at.getTime() <= startAt.getTime() ? new Date(at.getTime() + 24 * 60 * 60 * 1000) : at;
  }, [night, end, startAt]);

  const match = guests.find((g) => g.name.toLowerCase() === name.trim().toLowerCase());
  const parsedAmount = Number(amount);
  const amountValid = amount.trim() !== '' && Number.isFinite(parsedAmount) && parsedAmount >= 0;
  const valid = name.trim().length > 0 && startAt != null && endAt != null && amountValid;

  async function save() {
    if (!valid || !startAt || !endAt) return;
    setBusy(true);
    setError(null);
    try {
      await addManualSessionLog({
        stationId,
        guestId: match?.id,
        guestName: name,
        guestPhone: match?.phone,
        startTime: startAt,
        endTime: endAt,
        amount: parsedAmount,
        rate: rateForStation(stationId, pricing),
        ...(payment === 'later' ? { payLater: true } : { payment }),
        remark,
      });
      onAdded();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? describeFirestoreError(err.message) : 'Could not save the session.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open onClose={onClose} title="Add past session">
      <div className={styles.form}>
        <Input
          label="Guest name"
          value={name}
          list="past-session-guests"
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
        <datalist id="past-session-guests">
          {guests.map((g) => (
            <option key={g.id} value={g.name} />
          ))}
        </datalist>
        {name.trim() && !match ? (
          <p className={styles.hint}>
            No saved guest by that name — the session is logged under the name as typed.
          </p>
        ) : null}

        <div>
          <p className={styles.fieldLabel}>Table</p>
          <select
            className={styles.select}
            value={stationId}
            onChange={(e) => setStationId(e.target.value)}
            aria-label="Table"
          >
            {ALL_STATIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <Input
          label="Night of"
          type="date"
          value={night}
          onChange={(e) => setNight(e.target.value)}
          hint="The business day it counts towards — a 2 am game belongs to the night before."
        />
        <div className={styles.timeRow}>
          <Input
            label="Start time"
            type="time"
            value={start}
            onChange={(e) => setStart(e.target.value)}
          />
          <Input
            label="End time"
            type="time"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
          />
        </div>

        {startAt && endAt ? (
          <p className={styles.hint}>
            Played {format(startAt, 'EEE d MMM, h:mm a')} → {format(endAt, 'h:mm a')} · books to{' '}
            <strong>{night}</strong>
            {format(startAt, 'yyyy-MM-dd') !== night
              ? ' (after midnight, so it stays on the night you picked)'
              : ''}
            .
          </p>
        ) : null}

        <Input
          label="Amount (₹)"
          value={amount}
          inputMode="decimal"
          onChange={(e) => setAmount(e.target.value)}
          error={amount.trim() !== '' && !amountValid ? 'Enter a non-negative number' : undefined}
        />

        <div>
          <p className={styles.fieldLabel}>Payment</p>
          <div className={styles.paymentRow}>
            {(['cash', 'card', 'online', 'mixed', 'later'] as const).map((p) => (
              <button
                key={p}
                type="button"
                className={`${styles.payBtn} ${payment === p ? styles.payBtnActive : ''}`}
                onClick={() => setPayment(p)}
                aria-pressed={payment === p}
              >
                {p === 'later' ? 'Pay later' : labelPayment(p)}
              </button>
            ))}
          </div>
        </div>

        <Input
          label="Remark (optional)"
          value={remark}
          onChange={(e) => setRemark(e.target.value)}
        />

        <p className={styles.note}>
          {payment === 'later'
            ? 'Saved as an unpaid bill — settle it from the log to book the income.'
            : 'Saved to the session log with a matching income entry in accounts.'}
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
          <Button onClick={() => void save()} disabled={!valid || busy}>
            {busy ? 'Saving…' : 'Save session'}
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
