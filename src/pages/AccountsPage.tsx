import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { addDoc, collection, deleteDoc, doc, serverTimestamp } from 'firebase/firestore';
import {
  Button,
  BottomSheet,
  ConfirmDialog,
  DateRangeFilter,
  Input,
  StampCard,
  StampPill,
} from '@/components/ui';
import { useAuthContext } from '@/auth/useAuthContext';
import { usePagedRows } from '@/hooks/usePagedRows';
import { db } from '@/lib/firebase';
import { businessDate, businessMonth } from '@/lib/businessDay';
import { fmtCurrency, round2 } from '@/lib/billing';
import { labelPayment, paymentSplit } from '@/lib/payments';
import { downloadXlsx } from '@/lib/exportXlsx';
import { presetRange } from '@/lib/dateRange';
import {
  accountSchema,
  stockMovementSchema,
  type Account,
  type AccountType,
  type PaymentMethod,
  type StockMovement,
} from '@/lib/schemas';
import { updateAccountAmount } from '@/lib/sessionActions';
import { EditAmountSheet } from '@/components/modals/EditAmountSheet';
import { BooksCheckSheet } from '@/components/modals/BooksCheckSheet';
import styles from './AccountsPage.module.css';

type Filter = 'all' | 'income' | 'expense' | 'session' | 'stock';

/** A ledger row, optionally a read-only synthetic entry (e.g. session snacks). */
type LedgerRow = Account & { readonly?: boolean };

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'income', label: 'Income' },
  { id: 'expense', label: 'Expense' },
  { id: 'session', label: 'Sessions' },
  { id: 'stock', label: 'Stock' },
];

function matchesFilter(row: Account, filter: Filter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'income':
    case 'expense':
      return row.type === filter;
    case 'session':
      return row.type === 'income' && row.source === 'session';
    case 'stock':
      return row.type === 'income' && row.source === 'stock';
  }
}

export function AccountsPage() {
  const [range, setRange] = useState(() => presetRange('30d'));
  const [filter, setFilter] = useState<Filter>('all');
  const [adding, setAdding] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingEdit, setPendingEdit] = useState<Account | null>(null);
  const [checking, setChecking] = useState(false);
  const auth = useAuthContext();
  const isAdmin = auth.status.state === 'authed' && auth.status.user.role === 'admin';

  const { rows, loading, loadingMore, hasMore, total, skipped, loadMore, loadAll, refresh } =
    usePagedRows<Account>({
      collectionPath: 'accounts',
      parse: (id, data) => {
        const parsed = accountSchema.safeParse({ ...data, id });
        return parsed.success ? parsed.data : undefined;
      },
      range,
      // Totals below are range figures — load the range, not one page.
      fetchAll: true,
    });

  // Snacks sold inside sessions live in stockMovements (the session's own
  // income row bundles them into the table bill), so surface them under the
  // Stock filter for a complete stock-revenue picture. Only fetched while
  // that filter is active — it is the one view that needs them.
  const { rows: movements, refresh: refreshMovements } = usePagedRows<StockMovement>({
    collectionPath: 'stockMovements',
    parse: (id, data) => {
      const parsed = stockMovementSchema.safeParse({ ...data, id });
      return parsed.success ? parsed.data : undefined;
    },
    range,
    enabled: filter === 'stock',
    fetchAll: true,
  });

  const sessionStockRows = useMemo<LedgerRow[]>(
    () =>
      movements
        .filter((m) => m.type === 'sale' && m.source === 'session')
        .map((m) => ({
          id: `mv-${m.id}`,
          type: 'income' as const,
          source: 'stock' as const,
          category: m.name,
          amount: m.amount ?? 0,
          remark: `${m.qty > 1 ? `× ${m.qty} · ` : ''}sold in session`,
          businessDate: m.businessDate,
          businessMonth: m.businessMonth,
          createdAt: m.createdAt,
          readonly: true,
        })),
    [movements],
  );

  const filtered = useMemo<LedgerRow[]>(() => {
    const base = rows.filter((r) => matchesFilter(r, filter));
    if (filter !== 'stock') return base;
    return [...base, ...sessionStockRows].sort((a, b) =>
      a.businessDate < b.businessDate ? 1 : -1,
    );
  }, [rows, filter, sessionStockRows]);

  // Stats follow the active filter so "Sessions" / "Stock" surface that
  // slice's revenue (and its cash/online split) directly.
  const totals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let cash = 0;
    let online = 0;
    for (const r of filtered) {
      if (r.type === 'income') {
        income += r.amount;
        // Session-snack rows carry no per-snack payment split, so they add to
        // revenue but not to the cash/online reconciliation.
        if (!r.readonly) {
          const s = paymentSplit({
            payment: r.payment ?? 'cash',
            amount: r.amount,
            cashAmount: r.cashAmount,
            onlineAmount: r.onlineAmount,
          });
          cash += s.cash;
          online += s.online;
        }
      } else {
        expense += r.amount;
      }
    }
    return {
      income,
      expense,
      profit: round2(income - expense),
      cash: round2(cash),
      online: round2(online),
    };
  }, [filtered]);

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
          <p className={styles.lede}>
            {loading
              ? 'Loading…'
              : total != null && total > rows.length
                ? `Showing ${rows.length} of ${total} entries in range.`
                : `${rows.length} ${rows.length === 1 ? 'entry' : 'entries'} in range.`}
          </p>
        </div>
        <div className={styles.headerActions}>
          {isAdmin ? (
            <Button
              variant="secondary"
              onClick={() => setChecking(true)}
              title="Cross-check bills, the ledger and the stock ledger for this range"
            >
              Books check
            </Button>
          ) : null}
          <Button variant="secondary" onClick={exportAll} disabled={filtered.length === 0}>
            Export .xlsx
          </Button>
          <Button onClick={() => setAdding(true)}>Add entry</Button>
        </div>
      </header>

      <DateRangeFilter value={range} onChange={setRange} />

      {skipped > 0 ? (
        <p className={styles.warning} role="alert">
          {skipped} ledger {skipped === 1 ? 'entry is' : 'entries are'} malformed and could not be
          shown, so the totals below exclude {skipped === 1 ? 'it' : 'them'}. Run Books check to see
          what needs fixing.
        </p>
      ) : null}

      <section className={styles.stats}>
        <Stat label="Income" amount={totals.income} accent="green" />
        <Stat label="Expense" amount={totals.expense} accent="red" />
        <Stat label="Profit" amount={totals.profit} accent="ink" />
        <Stat label="Cash collected" amount={totals.cash} accent="yellow" />
        <Stat label="Online collected" amount={totals.online} accent="purple" />
      </section>

      <div className={styles.filterRow} role="tablist" aria-label="Filter">
        {FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            role="tab"
            aria-selected={filter === f.id}
            className={`${styles.filterBtn} ${filter === f.id ? styles.filterBtnActive : ''}`}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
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
                <Row
                  row={r}
                  isAdmin={isAdmin}
                  onDelete={() => setPendingDelete(r)}
                  onEdit={() => setPendingEdit(r)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}

      {hasMore ? (
        <div className={styles.loadMore}>
          <p className={styles.loadMoreNote}>
            Totals above cover the {rows.length} loaded {rows.length === 1 ? 'entry' : 'entries'}
            {total != null ? ` of ${total}` : ''} — load the rest for the full range.
          </p>
          <div className={styles.loadMoreActions}>
            <Button variant="secondary" onClick={loadMore} disabled={loadingMore}>
              {loadingMore ? 'Loading…' : 'Load more'}
            </Button>
            <Button variant="ghost" onClick={loadAll} disabled={loadingMore}>
              Load all
            </Button>
          </div>
        </div>
      ) : null}

      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Add ledger entry">
        <AddEntryForm
          onDone={() => {
            setAdding(false);
            refresh();
          }}
        />
      </BottomSheet>

      {checking ? (
        <BooksCheckSheet
          range={range}
          onRepaired={() => {
            refresh();
            refreshMovements();
          }}
          onClose={() => setChecking(false)}
        />
      ) : null}

      <ConfirmDialog
        open={pendingDelete != null}
        title="Delete this entry?"
        body={
          pendingDelete ? (
            <>
              Removing the <strong>{pendingDelete.type}</strong> of{' '}
              <strong>{fmtCurrency(pendingDelete.amount)}</strong> ({pendingDelete.category}).
              {pendingDelete.source === 'session' ? (
                <>
                  {' '}
                  This entry was created automatically by a session checkout — the matching
                  session-log row will stay.
                </>
              ) : null}
            </>
          ) : null
        }
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />

      {pendingEdit ? (
        <EditAmountSheet
          open
          title={`Edit amount · ${pendingEdit.category}`}
          currentAmount={pendingEdit.amount}
          cascadeNote={
            pendingEdit.sessionLogId
              ? 'The linked session-log bill will be updated to the same amount.'
              : undefined
          }
          onSave={async (amount) => {
            await updateAccountAmount(
              { id: pendingEdit.id, sessionLogId: pendingEdit.sessionLogId },
              amount,
            );
            refresh();
          }}
          onClose={() => setPendingEdit(null)}
        />
      ) : null}
    </div>
  );

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'accounts', pendingDelete.id));
      setPendingDelete(null);
      refresh();
    } finally {
      setDeleting(false);
    }
  }
}

function Stat({
  label,
  amount,
  accent,
}: {
  label: string;
  amount: number;
  accent: 'green' | 'red' | 'ink' | 'yellow' | 'purple';
}) {
  return (
    <StampCard accent={accent} className={styles.statCard}>
      <p className={styles.statLabel}>{label}</p>
      <p className={styles.statAmount}>{fmtCurrency(amount)}</p>
    </StampCard>
  );
}

function Row({
  row,
  isAdmin,
  onDelete,
  onEdit,
}: {
  row: LedgerRow;
  isAdmin: boolean;
  onDelete: () => void;
  onEdit: () => void;
}) {
  return (
    <StampCard accent="paper" padded={false} className={styles.entryCard}>
      <div className={styles.entryBody}>
        <div className={styles.entryLead}>
          <p className={styles.entryCategory}>
            <strong>{row.category}</strong>
            {row.description ? (
              <span className={styles.entryDesc}> — {row.description}</span>
            ) : null}
            {row.readonly ? <StampPill tone="info">in session</StampPill> : null}
          </p>
          <p className={styles.entryMeta}>
            {row.businessDate}
            {row.payment ? <> · {labelPayment(row.payment)}</> : null} · {row.source}
            {row.payment === 'mixed' ? (
              <>
                {' '}
                (Cash {fmtCurrency(row.cashAmount ?? 0)} · Online{' '}
                {fmtCurrency(row.onlineAmount ?? 0)})
              </>
            ) : null}
          </p>
        </div>
        <div className={styles.entryRight}>
          <StampPill tone={row.type === 'income' ? 'available' : 'occupied'}>
            {row.type === 'income' ? '+' : '−'} {fmtCurrency(row.amount)}
          </StampPill>
          {isAdmin && !row.readonly ? (
            <>
              <Button size="sm" variant="ghost" onClick={onEdit}>
                Edit
              </Button>
              <Button size="sm" variant="ghost" onClick={onDelete}>
                Delete
              </Button>
            </>
          ) : null}
        </div>
      </div>
      {row.remark ? <p className={styles.remark}>{row.remark}</p> : null}
    </StampCard>
  );
}

interface DayGroup {
  day: string;
  entries: LedgerRow[];
}

function groupByDate(rows: LedgerRow[]): DayGroup[] {
  const byDay = new Map<string, LedgerRow[]>();
  for (const r of rows) {
    const list = byDay.get(r.businessDate) ?? [];
    list.push(r);
    byDay.set(r.businessDate, list);
  }
  const groups: DayGroup[] = [];
  for (const [day, entries] of byDay) {
    // The server orders by business date only, so settle ties here.
    entries.sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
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
      const now = new Date();
      await addDoc(collection(db, 'accounts'), {
        type,
        source: 'manual',
        category: category.trim(),
        amount: parsedAmount,
        ...(payment ? { payment } : {}),
        ...(payment === 'mixed' ? { cashAmount: round2(parsedCash || 0), onlineAmount } : {}),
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
          {(['cash', 'card', 'online', 'mixed'] as const).map((p) => (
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
