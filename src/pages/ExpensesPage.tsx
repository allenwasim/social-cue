import { useMemo, useState } from 'react';
import { Navigate } from 'react-router';
import { format, parseISO } from 'date-fns';
import { BottomSheet, Button, DateRangeFilter, StampCard } from '@/components/ui';
import { LedgerEntryForm } from '@/components/modals/LedgerEntryForm';
import { usePagedRows } from '@/hooks/usePagedRows';
import { useReadOnly } from '@/hooks/useReadOnly';
import { fmtCurrency, round2 } from '@/lib/billing';
import { presetRange } from '@/lib/dateRange';
import { labelPayment } from '@/lib/payments';
import { accountSchema, type Account } from '@/lib/schemas';
import { FLOOR_PATH } from '@/routes/paths';
import styles from './ExpensesPage.module.css';

/**
 * Staff's view of the ledger: they log what was spent from the shop and see
 * every expense entry, but never income. Rules allow staff to read only
 * `type == 'expense'` rows, so the query filters on it to pass.
 */
export function ExpensesPage() {
  const readOnly = useReadOnly();
  const [range, setRange] = useState(() => presetRange('month'));
  const [adding, setAdding] = useState(false);
  const { rows, loading, loadingMore, hasMore, skipped, error, loadMore, loadAll, refresh } =
    usePagedRows<Account>({
      collectionPath: 'accounts',
      where: { field: 'type', value: 'expense' },
      parse: (id, data) => {
        const parsed = accountSchema.safeParse({ ...data, id });
        return parsed.success ? parsed.data : undefined;
      },
      range,
      // The total below is a range figure — load the whole range.
      fetchAll: true,
      enabled: !readOnly,
    });

  const sorted = useMemo(
    () =>
      // The server orders by business date only; newest entry first within a day.
      [...rows].sort(
        (a, b) =>
          b.businessDate.localeCompare(a.businessDate) ||
          b.createdAt.toMillis() - a.createdAt.toMillis(),
      ),
    [rows],
  );
  const total = round2(rows.reduce((sum, r) => sum + r.amount, 0));

  if (readOnly) return <Navigate to={FLOOR_PATH} replace />;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Expenses</h1>
          <p className={styles.lede}>
            {loading
              ? 'Loading…'
              : `${fmtCurrency(total)} spent across ${rows.length} entr${rows.length === 1 ? 'y' : 'ies'}${hasMore ? ' loaded' : ''}.`}
          </p>
        </div>
        <Button onClick={() => setAdding(true)}>Add expense</Button>
      </header>

      <DateRangeFilter value={range} onChange={setRange} />

      {skipped > 0 ? (
        <p className={styles.warning} role="alert">
          {skipped} expense {skipped === 1 ? 'entry is' : 'entries are'} malformed and not shown.
        </p>
      ) : null}

      {error ? (
        <div className={styles.empty} role="alert">
          <p>Could not load expenses: {error}</p>
          <Button variant="secondary" onClick={refresh}>
            Try again
          </Button>
        </div>
      ) : !loading && sorted.length === 0 ? (
        <p className={styles.empty}>No expenses in this range.</p>
      ) : (
        <ul className={styles.list}>
          {sorted.map((row) => (
            <li key={row.id}>
              <ExpenseRow row={row} />
            </li>
          ))}
        </ul>
      )}

      {hasMore ? (
        <div className={styles.loadMore}>
          <Button variant="secondary" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading…' : 'Load more'}
          </Button>
          <Button variant="ghost" onClick={loadAll} disabled={loadingMore}>
            Load all
          </Button>
        </div>
      ) : null}

      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Add expense">
        <LedgerEntryForm
          expenseOnly
          onSaved={() => {
            setAdding(false);
            refresh();
          }}
          onCancel={() => setAdding(false)}
        />
      </BottomSheet>
    </div>
  );
}

function ExpenseRow({ row }: { row: Account }) {
  return (
    <StampCard accent="paper" padded={false} className={styles.row}>
      <div className={styles.rowBody}>
        <div className={styles.rowLead}>
          <p className={styles.category}>
            <strong>{row.category}</strong>
            {row.description ? <span className={styles.desc}> — {row.description}</span> : null}
          </p>
          <p className={styles.meta}>
            {format(parseISO(row.businessDate), 'd MMM yyyy')}
            {row.payment ? <> · {labelPayment(row.payment)}</> : null}
            {row.payment === 'mixed' ? (
              <>
                {' '}
                (Cash {fmtCurrency(row.cashAmount ?? 0)} · Online{' '}
                {fmtCurrency(row.onlineAmount ?? 0)})
              </>
            ) : null}
          </p>
          {row.remark ? <p className={styles.remark}>{row.remark}</p> : null}
        </div>
        <span className={styles.amount}>{fmtCurrency(row.amount)}</span>
      </div>
    </StampCard>
  );
}
