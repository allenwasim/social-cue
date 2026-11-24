import { useState } from 'react';
import { format } from 'date-fns';
import {
  addDoc,
  collection,
  deleteField,
  doc,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { Button, Input } from '@/components/ui';
import { EXPENSE_CATEGORIES } from '@/lib/expenseCategories';
import { db } from '@/lib/firebase';
import { round2 } from '@/lib/billing';
import {
  ledgerEntryError,
  ledgerEntryFields,
  ledgerEntryInputOf,
  OPTIONAL_LEDGER_FIELDS,
} from '@/lib/ledgerEntry';
import { labelPayment } from '@/lib/payments';
import type { Account, AccountType, PaymentMethod } from '@/lib/schemas';
import styles from './LedgerEntryForm.module.css';

interface LedgerEntryFormProps {
  /** A manual row to edit in place; omit to add a new one. */
  entry?: Account;
  /** Hides the income option — staff may log spending but not revenue. */
  expenseOnly?: boolean;
  onSaved: () => void;
  /** Omit to hide the Cancel button (e.g. when the form is the whole page). */
  onCancel?: () => void;
}

/** A manual accounts row: money spent from (or paid into) the shop off the floor. */
export function LedgerEntryForm({
  entry,
  expenseOnly = false,
  onSaved,
  onCancel,
}: LedgerEntryFormProps) {
  const initial = entry ? ledgerEntryInputOf(entry) : null;
  const [type, setType] = useState<AccountType>(initial?.type ?? 'expense');
  const [category, setCategory] = useState(initial?.category ?? 'Misc');
  const [date, setDate] = useState(initial?.businessDate ?? format(new Date(), 'yyyy-MM-dd'));
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '');
  const [payment, setPayment] = useState<PaymentMethod | ''>(initial ? initial.payment : 'cash');
  const [cash, setCash] = useState(initial?.payment === 'mixed' ? String(initial.cash) : '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [remark, setRemark] = useState(initial?.remark ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedAmount = Number(amount);
  const parsedCash = Number(cash);
  const onlineAmount = round2((parsedAmount || 0) - (parsedCash || 0));
  const mixedValid =
    payment !== 'mixed' ||
    (Number.isFinite(parsedCash) && parsedCash >= 0 && parsedCash <= parsedAmount);
  // An older entry may carry a category that is no longer offered; keep it pickable.
  const legacyCategory =
    type === 'expense' && category && !EXPENSE_CATEGORIES.includes(category) ? category : null;

  async function submit() {
    const input = {
      type,
      category,
      amount: parsedAmount,
      payment,
      cash: parsedCash || 0,
      description,
      remark,
      businessDate: date,
    };
    const problem = ledgerEntryError(input);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const fields = ledgerEntryFields(input);
      if (entry) {
        const cleared = Object.fromEntries(
          OPTIONAL_LEDGER_FIELDS.filter((key) => !(key in fields)).map((key) => [
            key,
            deleteField(),
          ]),
        );
        await updateDoc(doc(db, 'accounts', entry.id), { ...fields, ...cleared });
      } else {
        await addDoc(collection(db, 'accounts'), {
          ...fields,
          source: 'manual',
          createdAt: serverTimestamp(),
        });
      }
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
                if (t === type) return;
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
            {legacyCategory ? <option>{legacyCategory}</option> : null}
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
          {busy ? 'Saving…' : entry ? 'Save changes' : expenseOnly ? 'Save expense' : 'Save entry'}
        </Button>
      </div>
    </div>
  );
}
