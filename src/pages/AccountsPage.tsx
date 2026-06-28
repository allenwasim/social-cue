import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import { Button, BottomSheet, DateRangeFilter, Input, StampCard, StampPill } from '@/components/ui';
import { useDateRangeRows } from '@/hooks/useDateRangeRows';
import { db } from '@/lib/firebase';
import { businessDate, businessMonth } from '@/lib/businessDay';
import { fmtCurrency } from '@/lib/billing';
import { downloadXlsx } from '@/lib/exportXlsx';
import { presetRange } from '@/lib/dateRange';
import { accountSchema, type Account, type AccountType, type PaymentMethod } from '@/lib/schemas';
import styles from './AccountsPage.module.css';

type Filter = 'all' | 'income' | 'expense';

export function AccountsPage() {
  const [range, setRange] = useState(() => presetRange('30d'));
  const [filter, setFilter] = useState<Filter>('all');
  const [adding, setAdding] = useState(false);

  const { rows, loading } = useDateRangeRows<Account>({
    collectionPath: 'accounts',
    orderByField: 'businessDate',
    orderByDir: 'desc',
    parse: (id, data) => {
      const parsed = accountSchema.safeParse({ ...data, id });
      return parsed.success ? parsed.data : undefined;
    },
    range,
  });

  const filtered = useMemo(
    () => (filter === 'all' ? rows : rows.filter((r) => r.type === filter)),
    [rows, filter],
  );

  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    for (const r of rows) {
      if (r.type === 'income') income += r.amount;
      else expense += r.amount;
    }
    return { income, expense, profit: income - expense };
  }, [rows]);

  const grouped = useMemo(() => groupByDate(filtered), [filtered]);

  function exportAll() {
    const data = filtered.map((r) => ({
      Date: r.businessDate,
      Type: r.type,
      Source: r.source,
      Category: r.category,
      Amount: r.amount,
      Payment: r.payment ?? '',
      Description: r.description ?? '',
      Remark: r.remark,
    }));
    const stamp = `${format(range.from, 'yyyy-MM-dd')}_to_${format(range.to, 'yyyy-MM-dd')}`;
    downloadXlsx(data, `accounts_${stamp}.xlsx`);
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Accounts</h1>
          <p className={styles.lede}>{loading ? 'Loading…' : `${rows.length} entries in range.`}</p>
        </div>
        <div className={styles.headerActions}>
          <Button variant="secondary" onClick={exportAll} disabled={filtered.length === 0}>
            Export .xlsx
          </Button>
          <Button onClick={() => setAdding(true)}>Add entry</Button>
        </div>
      </header>

      <DateRangeFilter value={range} onChange={setRange} />

      <section className={styles.stats}>
        <Stat label="Income" amount={totals.income} accent="green" />
        <Stat label="Expense" amount={totals.expense} accent="red" />
        <Stat label="Profit" amount={totals.profit} accent="ink" />
      </section>

      <div className={styles.filterRow} role="tablist" aria-label="Filter">
        {(['all', 'income', 'expense'] as const).map((f) => (
          <button
            key={f}
            type="button"
            role="tab"
            aria-selected={filter === f}
            className={`${styles.filterBtn} ${filter === f ? styles.filterBtnActive : ''}`}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? 'All' : f === 'income' ? 'Income' : 'Expense'}
          </button>
        ))}
      </div>

      {grouped.length === 0 && !loading ? (
        <p className={styles.empty}>No entries match the current filter.</p>
      ) : null}

      {grouped.map(({ day, entries }) => (
        <section key={day}>
          <h2 className={styles.monthHeading}>{format(new Date(day), 'EEE, d MMM yyyy')}</h2>
          <ul className={styles.entries}>
            {entries.map((r) => (
              <li key={r.id}>
                <Row row={r} />
              </li>
            ))}
          </ul>
        </section>
      ))}

      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Add ledger entry">
        <AddEntryForm onDone={() => setAdding(false)} />
      </BottomSheet>
    </div>
  );
}

function Stat({
  label,
  amount,
  accent,
}: {
  label: string;
  amount: number;
  accent: 'green' | 'red' | 'ink';
}) {
  return (
    <StampCard accent={accent} className={styles.statCard}>
      <p className={styles.statLabel}>{label}</p>
      <p className={styles.statAmount}>{fmtCurrency(amount)}</p>
    </StampCard>
  );
}

function Row({ row }: { row: Account }) {
  async function remove() {
    await deleteDoc(doc(db, 'accounts', row.id));
  }
  return (
    <StampCard accent="paper" padded={false} className={styles.entryCard}>
      <div className={styles.entryBody}>
        <div className={styles.entryLead}>
          <p className={styles.entryCategory}>
            <strong>{row.category}</strong>
            {row.description ? (
              <span className={styles.entryDesc}> — {row.description}</span>
            ) : null}
          </p>
          <p className={styles.entryMeta}>
            {row.businessDate}
            {row.payment ? <> · {row.payment}</> : null} · {row.source}
          </p>
        </div>
        <div className={styles.entryRight}>
          <StampPill tone={row.type === 'income' ? 'available' : 'occupied'}>
            {row.type === 'income' ? '+' : '−'} {fmtCurrency(row.amount)}
          </StampPill>
          {row.source === 'manual' ? (
            <Button size="sm" variant="ghost" onClick={() => void remove()}>
              Delete
            </Button>
          ) : null}
        </div>
      </div>
      {row.remark ? <p className={styles.remark}>{row.remark}</p> : null}
    </StampCard>
  );
}

interface DayGroup {
  day: string;
  entries: Account[];
}

function groupByDate(rows: Account[]): DayGroup[] {
  const byDay = new Map<string, Account[]>();
  for (const r of rows) {
    const list = byDay.get(r.businessDate) ?? [];
    list.push(r);
    byDay.set(r.businessDate, list);
  }
  const groups: DayGroup[] = [];
  for (const [day, entries] of byDay) {
    groups.push({ day, entries });
  }
  groups.sort((a, b) => (a.day < b.day ? 1 : -1));
  return groups;
}

function AddEntryForm({ onDone }: { onDone: () => void }) {
  const [type, setType] = useState<AccountType>('expense');
  const [category, setCategory] = useState('');
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState<PaymentMethod | ''>('cash');
  const [description, setDescription] = useState('');
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    const parsedAmount = Number(amount);
    if (!category.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError('Enter a category and a positive amount.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const now = new Date();
      await addDoc(collection(db, 'accounts'), {
        type,
        source: 'manual',
        category: category.trim(),
        amount: parsedAmount,
        ...(payment ? { payment } : {}),
        ...(description.trim() ? { description: description.trim() } : {}),
        remark: remark.trim(),
        businessDate: businessDate(now),
        businessMonth: businessMonth(now),
        createdAt: serverTimestamp(),
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.form}>
      <div className={styles.typeToggle} role="tablist">
        {(['income', 'expense'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={type === t}
            className={`${styles.typeBtn} ${type === t ? styles.typeBtnActive : ''}`}
            onClick={() => setType(t)}
          >
            {t === 'income' ? 'Income' : 'Expense'}
          </button>
        ))}
      </div>
      <Input label="Category" value={category} onChange={(e) => setCategory(e.target.value)} />
      <Input
        label="Amount (₹)"
        value={amount}
        inputMode="decimal"
        onChange={(e) => setAmount(e.target.value)}
      />
      <div>
        <p className={styles.fieldLabel}>Payment</p>
        <div className={styles.paymentRow}>
          {(['cash', 'card', 'online'] as const).map((p) => (
            <button
              key={p}
              type="button"
              className={`${styles.payBtn} ${payment === p ? styles.payBtnActive : ''}`}
              onClick={() => setPayment(p)}
              aria-pressed={payment === p}
            >
              {p === 'cash' ? 'Cash' : p === 'card' ? 'Card' : 'Online'}
            </button>
          ))}
        </div>
      </div>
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
        <Button variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={() => void submit()} disabled={busy}>
          {busy ? 'Saving…' : 'Save entry'}
        </Button>
      </div>
    </div>
  );
}
