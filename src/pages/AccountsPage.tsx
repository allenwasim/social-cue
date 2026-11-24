import { filterAccounts } from '@/lib/accountFilters';
import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { deleteDoc, doc } from 'firebase/firestore';
import {
  Button,
  BottomSheet,
  ConfirmDialog,
  DateRangeFilter,
  StampCard,
  StampPill,
} from '@/components/ui';
import { useAuthContext } from '@/auth/useAuthContext';
import { usePagedRows } from '@/hooks/usePagedRows';
import { db } from '@/lib/firebase';
import { summarizeMoney } from '@/lib/analytics';
import { fmtCurrency } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import { downloadXlsx } from '@/lib/exportXlsx';
import { presetRange } from '@/lib/dateRange';
import { EXPENSE_CATEGORIES } from '@/lib/expenseCategories';
import { accountSchema, sessionLogSchema, type Account, type SessionLog } from '@/lib/schemas';
import { updateAccountBilling } from '@/lib/sessionActions';
import { EditBillingSheet } from '@/components/modals/EditBillingSheet';
import { BooksCheckSheet } from '@/components/modals/BooksCheckSheet';
import { LedgerEntryForm } from '@/components/modals/LedgerEntryForm';
import styles from './AccountsPage.module.css';

type Filter = 'all' | 'income' | 'expense' | 'session' | 'stock';

/** A ledger row, optionally a read-only synthetic entry (e.g. session snacks). */
type LedgerRow = Account & { readonly?: boolean };

const FILTERS: { id: Filter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'income', label: 'Income' },
  { id: 'expense', label: 'Expense' },
  { id: 'session', label: 'Session sales only' },
  { id: 'stock', label: 'Stock sales only' },
];

export function AccountsPage() {
  const [range, setRange] = useState(() => presetRange('month'));
  const [filter, setFilter] = useState<Filter>('all');
  const [adding, setAdding] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Account | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingEdit, setPendingEdit] = useState<Account | null>(null);
  const [checking, setChecking] = useState(false);
  const auth = useAuthContext();
  const isAdmin = auth.status.state === 'authed' && auth.status.user.role === 'admin';

  const { rows, loading, loadingMore, hasMore, total, skipped, error, loadMore, loadAll, refresh } =
    usePagedRows<Account>({
      collectionPath: 'accounts',
      parse: (id, data) => {
        const parsed = accountSchema.safeParse({ ...data, id });
        return parsed.success ? parsed.data : undefined;
      },
      range,
      // Totals below are range figures — load the range, not one page.
      fetchAll: true,
      fetchAllPageSize: 250,
    });

  const {
    rows: logs,
    loading: logsLoading,
    error: logsError,
    hasMore: logsHasMore,
    loadAll: loadAllLogs,
    refresh: refreshMovements,
  } = usePagedRows<SessionLog>({
    collectionPath: 'sessionLog',
    parse: (id, data) => {
      const parsed = sessionLogSchema.safeParse({ ...data, id });
      return parsed.success ? parsed.data : undefined;
    },
    range,
    fetchAll: true,
    fetchAllPageSize: 250,
  });
  const figuresLoading = loading || logsLoading;
  const figuresUnavailable = !!error || !!logsError;
  const filtered = useMemo<LedgerRow[]>(() => {
    return filterAccounts(rows, logs, filter);
  }, [rows, logs, filter]);

  // Stats follow the active filter so "Sessions" / "Stock" surface that
  // slice's revenue (and its cash/online split) directly. Same function as
  // Analytics, so the unfiltered figures always match that page.
  const totals = useMemo(() => summarizeMoney(filtered, logs), [filtered, logs]);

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
          {isAdmin ? <Button onClick={() => setAdding(true)}>Add entry</Button> : null}
          <details className={styles.tools}>
            <summary>Tools</summary>
            <div>
              <Button
                variant="secondary"
                onClick={exportAll}
                disabled={
                  figuresLoading ||
                  figuresUnavailable ||
                  hasMore ||
                  logsHasMore ||
                  filtered.length === 0
                }
              >
                Export .xlsx
              </Button>
              {isAdmin ? (
                <Button variant="secondary" onClick={() => setChecking(true)}>
                  Books check
                </Button>
              ) : null}
            </div>
          </details>
        </div>
      </header>

      <div className={styles.filters}>
        <DateRangeFilter value={range} onChange={setRange} />
        <label className={styles.mobileFilter}>
          Show
          <select
            aria-label="Account type"
            value={filter}
            onChange={(e) => setFilter(e.target.value as Filter)}
          >
            {FILTERS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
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
      </div>
      {error ? (
        <p className={styles.warning} role="alert">
          Could not load the ledger.{' '}
          <Button variant="ghost" onClick={refresh}>
            Retry
          </Button>
        </p>
      ) : null}
      {figuresLoading ? (
        <p className={styles.lede} role="status">
          {rows.length ? `${rows.length} entries loaded · completing totals…` : 'Loading ledger…'}
        </p>
      ) : null}

      {skipped > 0 ? (
        <p className={styles.warning} role="alert">
          {skipped} ledger {skipped === 1 ? 'entry is' : 'entries are'} malformed and could not be
          shown, so the totals below exclude {skipped === 1 ? 'it' : 'them'}. Run Books check to see
          what needs fixing.
        </p>
      ) : null}

      {(filter === 'session' || filter === 'stock') && (logsLoading || logsError || logsHasMore) ? (
        <p role="status">
          {logsError
            ? 'Could not load session stock details. Totals may be incomplete.'
            : logsLoading
              ? 'Loading session stock details…'
              : 'More session details are available; totals are incomplete.'}
          {logsHasMore ? (
            <Button variant="ghost" onClick={loadAllLogs}>
              Load remaining session details
            </Button>
          ) : null}
        </p>
      ) : null}
      <section className={styles.stats} aria-label="Financial summary" aria-busy={figuresLoading}>
        <Stat
          label="Income"
          amount={figuresLoading || figuresUnavailable ? null : totals.income}
          accent="green"
        />
        <Stat
          label="Expense"
          amount={figuresLoading || figuresUnavailable ? null : totals.expense}
          accent="red"
        />
        <Stat
          label="Profit"
          amount={figuresLoading || figuresUnavailable ? null : totals.profit}
          accent="ink"
        />
      </section>

      <details className={styles.disclosure}>
        <summary>Payments & unpaid bills</summary>
        <div className={styles.stats}>
          {' '}
          <Stat
            label="Cash collected"
            amount={figuresLoading || figuresUnavailable ? null : totals.cash}
            accent="yellow"
          />
          <Stat
            label="Online collected"
            amount={figuresLoading || figuresUnavailable ? null : totals.online}
            accent="purple"
          />
          <Stat
            label={`Unpaid bills · ${totals.unpaidCount}`}
            amount={figuresLoading || figuresUnavailable ? null : totals.unpaid}
            accent="orange"
          />
        </div>
      </details>
      <details className={styles.disclosure}>
        <summary>Expenses by category</summary>
        <section aria-label="Expenses by category" className={styles.categoryList}>
          {Array.from(
            new Set([
              ...EXPENSE_CATEGORIES,
              ...rows.filter((r) => r.type === 'expense').map((r) => r.category),
            ]),
          ).map((category) => (
            <div key={category} className={styles.categoryRow}>
              <span>{category}</span>
              <strong>
                {loading || error
                  ? '—'
                  : fmtCurrency(
                      rows
                        .filter((r) => r.type === 'expense' && r.category === category)
                        .reduce((sum, r) => sum + r.amount, 0),
                    )}
              </strong>
            </div>
          ))}
        </section>
      </details>
      <h2 className={styles.sectionHeading}>Transactions</h2>

      {grouped.length === 0 && !loading && !error ? (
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

      {hasMore && !loading ? (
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
        <LedgerEntryForm
          onSaved={() => {
            setAdding(false);
            refresh();
          }}
          onCancel={() => setAdding(false)}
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

      <BottomSheet
        open={pendingEdit?.source === 'manual'}
        onClose={() => setPendingEdit(null)}
        title="Edit ledger entry"
      >
        {pendingEdit?.source === 'manual' ? (
          <LedgerEntryForm
            key={pendingEdit.id}
            entry={pendingEdit}
            onSaved={() => {
              setPendingEdit(null);
              refresh();
            }}
            onCancel={() => setPendingEdit(null)}
          />
        ) : null}
      </BottomSheet>

      {pendingEdit && pendingEdit.source !== 'manual' ? (
        <EditBillingSheet
          title={`Edit entry · ${pendingEdit.category}`}
          currentAmount={pendingEdit.amount}
          currentPayment={pendingEdit.payment ?? 'cash'}
          currentCash={pendingEdit.cashAmount}
          onSave={async (patch) => {
            await updateAccountBilling(pendingEdit, patch);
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
  amount: number | null;
  accent: 'green' | 'red' | 'ink' | 'yellow' | 'purple' | 'orange';
}) {
  return (
    <StampCard accent={accent} className={styles.statCard}>
      <p className={styles.statLabel}>{label}</p>
      <p className={styles.statAmount}>{amount == null ? '—' : fmtCurrency(amount)}</p>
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
            {row.readonly ? <StampPill tone="info">session portion</StampPill> : null}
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
