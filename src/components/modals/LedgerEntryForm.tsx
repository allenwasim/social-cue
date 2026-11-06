import { useState } from 'react';
import { format } from 'date-fns';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Button, Input } from '@/components/ui';
import { EXPENSE_CATEGORIES } from '@/lib/expenseCategories';
import { db } from '@/lib/firebase';
import { round2 } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import type { AccountType, PaymentMethod } from '@/lib/schemas';
import styles from './LedgerEntryForm.module.css';

interface LedgerEntryFormProps {
  /** Hides the income option — staff may log spending but not revenue. */
  expenseOnly?: boolean;
  onSaved: () => void;
  /** Omit to hide the Cancel button (e.g. when the form is the whole page). */
  onCancel?: () => void;
}

/** A manual accounts row: money spent from (or paid into) the shop off the floor. */
export function LedgerEntryForm({ expenseOnly = false, onSaved, onCancel }: LedgerEntryFormProps) {
  const [type, setType] = useState<AccountType>('expense');
  const [category, setCategory] = useState('Misc');
  const [date, setDate] = useState(() => format(new Date(), 'yyyy-MM-dd'));
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState<PaymentMethod | ''>('cash');
  const [cash, setCash] = useState('');
  const [description, setDescription] = useState('');
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedAmount = Number(amount);
  const parsedCash = Number(cash);
  const onlineAmount = round2((parsedAmount || 0) - (parsedCash || 0));
  const mixedValid =
    payment !== 'mixed' ||
    (Number.isFinite(parsedCash) && parsedCash >= 0 && parsedCash <= parsedAmount);

  async function submit() {
    if (!category.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a category and a positive amount.');
      return;
    }
    if (!mixedValid) {
      setError('Cash must be between 0 and the amount.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Choose an entry date.');
      await addDoc(collection(db, 'accounts'), {
        type,
        source: 'manual',
        category: category.trim(),
        amount: parsedAmount,
        ...(payment ? { payment } : {}),
        ...(payment === 'mixed' ? { cashAmount: round2(parsedCash || 0), onlineAmount } : {}),
        ...(description.trim() ? { description: description.trim() } : {}),
        remark: remark.trim(),
        businessDate: date,
        businessMonth: date.slice(0, 7),
        createdAt: serverTimestamp(),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.form}>
      {expenseOnly ? null : (
        <div className={styles.typeToggle} role="tablist">
          {(['income', 'expense'] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={type === t}
              className={`${styles.typeBtn} ${type === t ? styles.typeBtnActive : ''}`}
              onClick={() => {
                setType(t);
                setCategory(t === 'expense' ? 'Misc' : '');
              }}
            >
              {t === 'income' ? 'Income' : 'Expense'}
            </button>
          ))}
        </div>
      )}
      <Input label="Date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      {type === 'expense' ? (
        <label>
          Category
          <select
            className="ledger-category-select"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {EXPENSE_CATEGORIES.slice(0, 3).map((c) => (
              <option key={c}>{c}</option>
            ))}
            <optgroup label="Utilities">
              {EXPENSE_CATEGORIES.slice(3, 7).map((c) => (
                <option key={c}>{c}</option>
              ))}
            </optgroup>
            {EXPENSE_CATEGORIES.slice(7).map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </label>
      ) : (
        <Input label="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
      )}
      <Input
        label="Amount (₹)"
        value={amount}
        inputMode="decimal"
        onChange={(e) => setAmount(e.target.value)}
      />
      <div>
        <p className={styles.fieldLabel}>Payment</p>
        <div className={styles.paymentRow}>
          {(['cash', 'online', 'mixed'] as const).map((p) => (
            <button
              key={p}
              type="button"
              className={`${styles.payBtn} ${payment === p ? styles.payBtnActive : ''}`}
              onClick={() => setPayment(p)}
              aria-pressed={payment === p}
            >
              {labelPayment(p)}
            </button>
          ))}
        </div>
      </div>
      {payment === 'mixed' ? (
        <div className={styles.mixedRow}>
          <Input
            label="Cash (₹)"
            value={cash}
            inputMode="decimal"
            onChange={(e) => setCash(e.target.value)}
            error={mixedValid ? undefined : 'Between 0 and amount'}
          />
          <Input label="Online (₹)" value={mixedValid ? String(onlineAmount) : '—'} readOnly />
        </div>
      ) : null}
      <Input
        label="Description"
        value={description}
        onChange={(e) => setDescription(e.target.value)}
      />
      <Input label="Remark" value={remark} onChange={(e) => setRemark(e.target.value)} />
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.formActions}>
        {onCancel ? (
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        ) : null}
        <Button onClick={() => void submit()} disabled={busy}>
          {busy ? 'Saving…' : expenseOnly ? 'Save expense' : 'Save entry'}
        </Button>
      </div>
    </div>
  );
}
