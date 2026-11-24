import { useUnpaidSessions } from '@/hooks/useUnpaidSessions';
import { useReadOnly } from '@/hooks/useReadOnly';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { format } from 'date-fns';
import {
  Button,
  ConfirmDialog,
  DateRangeFilter,
  Input,
  StampCard,
  StampPill,
} from '@/components/ui';
import { useAuthContext } from '@/auth/useAuthContext';
import { usePagedRows } from '@/hooks/usePagedRows';
import { downloadXlsx } from '@/lib/exportXlsx';
import { consolidateExtras, fmtCurrency, fmtDuration } from '@/lib/billing';
import { requireStation } from '@/lib/stations';
import { presetRange } from '@/lib/dateRange';
import { labelPayment, paymentSplit } from '@/lib/payments';
import { openWhatsAppReceipt } from '@/lib/receipt';
import { copyReceiptImageToClipboard } from '@/lib/receiptImage';
import { deleteSessionLogEntry, updateSessionLogBilling } from '@/lib/sessionActions';
import { AddPastSessionSheet } from '@/components/modals/AddPastSessionSheet';
import { AddSnackToLogSheet } from '@/components/modals/AddSnackToLogSheet';
import { EditBillingSheet } from '@/components/modals/EditBillingSheet';
import { SettleSheet } from '@/components/modals/SettleSheet';
import { useStockItems } from '@/hooks/useStockItems';
import { sessionLogSchema, type SessionLog } from '@/lib/schemas';
import { useUIStore } from '@/store/useUIStore';
import { FLOOR_PATH } from '@/routes/paths';
import styles from './SessionLogPage.module.css';

export function SessionLogPage() {
  const readOnly = useReadOnly();
  const navigate = useNavigate();
  const openStation = useUIStore((s) => s.openStation);
  const [view, setView] = useState<'all' | 'pending'>('all');
  const [search, setSearch] = useState('');
  const unpaid = useUnpaidSessions(view === 'pending');
  const [range, setRange] = useState(() => presetRange('today'));
  const auth = useAuthContext();
  const isAdmin = auth.status.state === 'authed' && auth.status.user.role === 'admin';
  const history = usePagedRows<SessionLog>({
    collectionPath: 'sessionLog',
    parse: (id, data) => {
      const parsed = sessionLogSchema.safeParse({ ...data, id });
      return parsed.success ? parsed.data : undefined;
    },
    range,
    enabled: view === 'all',
    // Day totals must cover whole days, so pull the range (capped) rather
    // than a page that could cut a day in half.
    fetchAll: true,
    fetchAllPageSize: 250,
  });

  const { loadingMore, loadMore, loadAll, refresh } = history;
  const { rows, loading, skipped, error } = view === 'pending' ? unpaid : history;
  const hasMore = view === 'all' && history.hasMore;
  const total = view === 'pending' ? unpaid.rows.length : history.total;
  const visibleRows = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter(
      (row) =>
        !term ||
        row.guestName.toLowerCase().includes(term) ||
        (row.guestPhone ?? '').includes(term),
    );
  }, [rows, search]);
  const outstanding = rows.reduce((sum, row) => sum + row.bill, 0);
  const grouped = useMemo(() => {
    const groups = groupByDay(visibleRows);
    return view === 'pending'
      ? groups.reverse().map((group) => ({ ...group, entries: group.entries.reverse() }))
      : groups;
  }, [visibleRows, view]);
  const [pendingDelete, setPendingDelete] = useState<SessionLog | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [pendingEdit, setPendingEdit] = useState<SessionLog | null>(null);
  const [settling, setSettling] = useState<SessionLog | null>(null);
  const [snackLogId, setSnackLogId] = useState<string | null>(null);
  const [addingPast, setAddingPast] = useState(false);
  const { items: stockItems } = useStockItems(snackLogId != null);
  // The sheet reads the LIVE row so the owed amount updates as snacks land.
  const snackLog = snackLogId ? (rows.find((r) => r.id === snackLogId) ?? null) : null;

  function exportAll() {
    const data = visibleRows.map((r) => ({
      Date: r.businessDate,
      Station:
        (r.legs?.length ?? 0) > 1
          ? r.legs!.map((l) => requireStation(l.stationId).label).join(' → ')
          : requireStation(r.stationId).label,
      Guest: r.guestName,
      Phone: r.guestPhone ?? '',
      Start: format(r.startTime.toDate(), 'yyyy-MM-dd HH:mm'),
      End: format(r.endTime.toDate(), 'yyyy-MM-dd HH:mm'),
      'Duration (min)': Math.round(r.durationSec / 60),
      'Rate (₹/hr)': r.rateSnapshot,
      Session: r.sessionBill,
      Extras: r.extras,
      Total: r.bill,
      'Min applied': r.minApplied ? 'yes' : '',
      Payment: r.payment ?? (r.pending ? 'pay later' : ''),
      Cash: r.payment === 'mixed' ? (r.cashAmount ?? '') : r.payment === 'cash' ? r.bill : '',
      Online: r.payment === 'mixed' ? (r.onlineAmount ?? '') : r.payment === 'online' ? r.bill : '',
      Remark: r.remark,
      'Table mode': r.tableMode ?? '',
    }));
    const stamp =
      view === 'pending'
        ? 'all-unpaid'
        : `${format(range.from, 'yyyy-MM-dd')}_to_${format(range.to, 'yyyy-MM-dd')}`;
    downloadXlsx(data, `session-log_${stamp}.xlsx`);
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteSessionLogEntry(pendingDelete.id);
      setPendingDelete(null);
      refresh();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Session log</h1>
          <p className={styles.lede}>
            {loading
              ? rows.length
                ? `${rows.length} sessions loaded · loading the rest…`
                : 'Loading sessions…'
              : total != null && total > rows.length
                ? `Showing ${rows.length} of ${total} sessions in range.`
                : `${rows.length} session${rows.length === 1 ? '' : 's'} ${view === 'pending' ? 'unpaid across all dates.' : 'in range.'}`}
          </p>
        </div>
        <div className={styles.headerActions}>
          <Button variant="secondary" disabled={readOnly} onClick={() => setAddingPast(true)}>
            Add past session
          </Button>
          <Button
            variant="secondary"
            onClick={exportAll}
            disabled={loading || !!error || visibleRows.length === 0}
          >
            Export .xlsx
          </Button>
        </div>
      </header>

      <div className={styles.filters}>
        <div className={styles.viewToggle} role="group" aria-label="Payment status">
          <Button
            aria-pressed={view === 'all'}
            variant={view === 'all' ? 'primary' : 'secondary'}
            onClick={() => setView('all')}
          >
            All sessions
          </Button>
          <Button
            aria-pressed={view === 'pending'}
            variant={view === 'pending' ? 'primary' : 'secondary'}
            onClick={() => setView('pending')}
          >
            All unpaid
          </Button>
        </div>
        {view === 'all' ? (
          <DateRangeFilter value={range} onChange={setRange} />
        ) : (
          <StampCard accent="orange" className={styles.outstanding}>
            <div>
              <p className={styles.balanceLabel}>
                {skipped > 0 ? 'Known outstanding balance' : 'Total outstanding'}
              </p>
              <p className={styles.balanceAmount}>
                {loading || error ? '—' : fmtCurrency(outstanding)}
              </p>
            </div>
            <p className={styles.balanceNote}>
              {loading
                ? 'Loading unpaid bills…'
                : error
                  ? 'Unpaid bills could not be loaded.'
                  : `${rows.length} unpaid bill${rows.length === 1 ? '' : 's'} · all dates · oldest first`}
            </p>
            <p className={styles.balanceNote}>
              Includes older months. Date filters do not apply here.
            </p>
          </StampCard>
        )}
        <Input
          label="Search guest or phone"
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>
      {loading && rows.length > 0 ? (
        <p className={styles.lede} role="status">
          Showing loaded sessions. Day totals update as the remaining sessions arrive.
        </p>
      ) : null}
      {view === 'pending' && search.trim() ? (
        <p className={styles.lede}>
          {visibleRows.length} matching bills ·{' '}
          {fmtCurrency(visibleRows.reduce((sum, row) => sum + row.bill, 0))}. Total outstanding
          above includes all guests.
        </p>
      ) : null}
      {error ? (
        <div className={styles.warning} role="alert">
          Could not load bills. Check your connection and try again.{' '}
          <Button variant="secondary" onClick={view === 'pending' ? unpaid.retry : refresh}>
            Retry
          </Button>
        </div>
      ) : null}

      {skipped > 0 ? (
        <p className={styles.warning} role="alert">
          {skipped} logged session{skipped === 1 ? '' : 's'} could not be read (malformed record)
          and {skipped === 1 ? 'is' : 'are'} missing from this list and its totals.
        </p>
      ) : null}

      {grouped.length === 0 && !loading && !error ? (
        <p className={styles.empty}>
          {search.trim()
            ? 'No guests match your search.'
            : view === 'pending'
              ? 'All caught up — no unpaid bills.'
              : 'No sessions logged in this range.'}
        </p>
      ) : null}

      {grouped.map(({ day, entries, total }) => (
        <div key={day} className={styles.dayBlock}>
          <header className={styles.dayHeader}>
            <h3>{format(new Date(day), 'EEE, d MMM yyyy')}</h3>
            <span className={styles.dayTotal}>
              {loading || hasMore ? 'Loaded · ' : ''}
              {fmtCurrency(total)}
            </span>
          </header>
          <ul className={styles.entries}>
            {entries.map((r) => (
              <li key={r.id}>
                <Entry
                  row={r}
                  isAdmin={isAdmin}
                  onDelete={() => setPendingDelete(r)}
                  onEdit={() => setPendingEdit(r)}
                  onSettle={() => setSettling(r)}
                  onAddSnack={() => setSnackLogId(r.id)}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}

      {hasMore && !loading ? (
        <div className={styles.loadMore}>
          <Button variant="secondary" onClick={loadMore} disabled={loadingMore}>
            {loadingMore ? 'Loading…' : 'Load more'}
          </Button>
          <Button variant="ghost" onClick={loadAll} disabled={loadingMore}>
            Load all
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={pendingDelete != null}
        title="Delete this session log?"
        body={
          pendingDelete ? (
            <>
              Removing <strong>{pendingDelete.guestName}</strong>&apos;s session on{' '}
              <strong>{requireStation(pendingDelete.stationId).label}</strong> (
              {fmtCurrency(pendingDelete.bill)}). The matching income entry in{' '}
              <strong>accounts</strong> will be removed too so the ledger stays in sync.
            </>
          ) : null
        }
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />

      {addingPast ? (
        <AddPastSessionSheet onAdded={refresh} onClose={() => setAddingPast(false)} />
      ) : null}

      {settling ? (
        <SettleSheet
          log={settling}
          onClose={() => {
            setSettling(null);
            refresh();
          }}
          onContinued={(stationId) => {
            setSettling(null);
            openStation(stationId);
            void navigate(FLOOR_PATH);
          }}
        />
      ) : null}

      {snackLog ? (
        <AddSnackToLogSheet
          log={snackLog}
          stockItems={stockItems}
          onClose={() => {
            setSnackLogId(null);
            refresh();
          }}
        />
      ) : null}

      {pendingEdit ? (
        <EditBillingSheet
          title={`Edit bill · ${pendingEdit.guestName}`}
          pending={pendingEdit.pending ?? false}
          currentAmount={pendingEdit.bill}
          currentPayment={pendingEdit.payment ?? 'cash'}
          currentCash={pendingEdit.cashAmount}
          onSave={async (patch) => {
            await updateSessionLogBilling(pendingEdit.id, patch);
            refresh();
          }}
          onClose={() => setPendingEdit(null)}
        />
      ) : null}
    </div>
  );
}

interface EntryProps {
  row: SessionLog;
  isAdmin: boolean;
  onDelete: () => void;
  onEdit: () => void;
  onSettle: () => void;
  onAddSnack: () => void;
}

function Entry({ row, isAdmin, onDelete, onEdit, onSettle, onAddSnack }: EntryProps) {
  const station = requireStation(row.stationId);
  const moved = (row.legs?.length ?? 0) > 1;
  // Concurrent tables (legs carry wall-clock bounds) read as a set, not a path.
  const concurrent = moved && row.legs!.some((l) => l.startMs != null && l.endMs != null);
  const stationLabel = moved
    ? `${row.legs!.length} tables · ${row
        .legs!.map((l) => requireStation(l.stationId).shortLabel)
        .join(concurrent ? ' + ' : ' → ')}`
    : station.label;
  const [billState, setBillState] = useState<'idle' | 'copied' | 'error'>('idle');
  const readOnly = useReadOnly();
  const [expanded, setExpanded] = useState(false);
  // Multi-table visits list per-table durations in the breakdown; the header
  // shows the wall-clock window so it can't exceed the start → end times.
  const visitSec = moved
    ? Math.max(0, Math.floor((row.endTime.toMillis() - row.startTime.toMillis()) / 1000))
    : row.durationSec;

  const canReceipt = row.payment != null;
  const receiptInput = {
    session: {
      stationId: row.stationId,
      guestName: row.guestName,
      ...(row.guestPhone ? { guestPhone: row.guestPhone } : {}),
      startTime: row.startTime,
      totalSec: row.durationSec,
      sessionBill: row.sessionBill,
      extras: row.extras,
      extrasItems: row.extrasItems,
      minApplied: row.minApplied,
      ...(row.legs ? { legs: row.legs } : {}),
    },
    finalBill: row.bill,
    payment: row.payment ?? 'cash',
    cashAmount: row.cashAmount,
    onlineAmount: row.onlineAmount,
    endTime: row.endTime.toDate(),
  };

  async function copyBill() {
    setBillState('idle');
    try {
      await copyReceiptImageToClipboard(receiptInput);
      setBillState('copied');
      setTimeout(() => setBillState('idle'), 2000);
    } catch (err) {
      console.error(err);
      setBillState('error');
      setTimeout(() => setBillState('idle'), 2500);
    }
  }

  return (
    <StampCard accent="paper" padded={false} className={styles.entry}>
      <div className={styles.entryBody}>
        <button
          type="button"
          className={styles.entryLead}
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
        >
          <span className={styles.chevron} aria-hidden="true" data-open={expanded}>
            ▸
          </span>
          <span>
            <span className={styles.entryGuest}>{row.guestName}</span>
            <span className={styles.entryMeta}>
              {stationLabel} · {format(row.startTime.toDate(), 'h:mm a')} →{' '}
              {format(row.endTime.toDate(), 'h:mm a')} · {fmtDuration(visitSec)}
            </span>
          </span>
        </button>
        <div className={styles.entryRight}>
          {row.pending ? (
            <StampPill tone="billing">Pay later</StampPill>
          ) : (
            <StampPill tone="info">{row.payment ? labelPayment(row.payment) : '—'}</StampPill>
          )}
          <span className={styles.entryAmount}>{fmtCurrency(row.bill)}</span>
          {row.pending && !readOnly ? (
            <>
              <Button size="sm" variant="secondary" onClick={onAddSnack}>
                Add snack
              </Button>
              <Button size="sm" onClick={onSettle}>
                Settle
              </Button>
            </>
          ) : null}
        </div>
      </div>
      {expanded ? (
        <>
          <EntryBreakdown row={row} />
          <div className={styles.entryActions}>
            {' '}
            <Button
              size="sm"
              variant="ghost"
              onClick={() => void copyBill()}
              title="Copy bill image"
              disabled={!canReceipt}
            >
              {billState === 'copied' ? 'Copied ✓' : billState === 'error' ? 'Failed' : 'Bill'}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openWhatsAppReceipt(receiptInput)}
              title="WhatsApp receipt"
              disabled={!canReceipt}
            >
              WhatsApp
            </Button>
            {isAdmin ? (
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
        </>
      ) : null}
      {row.remark ? <p className={styles.remark}>{row.remark}</p> : null}
    </StampCard>
  );
}

/** Itemised charges shown when a session-log card is expanded. */
function EntryBreakdown({ row }: { row: SessionLog }) {
  const moved = (row.legs?.length ?? 0) > 1;
  const split =
    row.payment === 'mixed'
      ? paymentSplit({
          payment: row.payment,
          amount: row.bill,
          cashAmount: row.cashAmount,
          onlineAmount: row.onlineAmount,
        })
      : null;

  return (
    <dl className={styles.breakdown}>
      {moved ? (
        row.legs!.map((leg, i) => (
          <div className={styles.breakdownRow} key={i}>
            <dt>
              {requireStation(leg.stationId).label} · {fmtDuration(leg.durationSec)}
              {leg.startMs != null && leg.endMs != null ? (
                <span className={styles.legTimes}>
                  {' '}
                  ({format(new Date(leg.startMs), 'h:mm a')} –{' '}
                  {format(new Date(leg.endMs), 'h:mm a')})
                </span>
              ) : null}
            </dt>
            <dd>{fmtCurrency(leg.amount)}</dd>
          </div>
        ))
      ) : (
        <div className={styles.breakdownRow}>
          <dt>Time {row.minApplied ? '(min charge)' : ''}</dt>
          <dd>{fmtCurrency(row.sessionBill)}</dd>
        </div>
      )}

      {row.extrasItems.length > 0 ? (
        <>
          <p className={styles.breakdownGroup}>Extras</p>
          {consolidateExtras(row.extrasItems).map((item, i) => (
            <div className={styles.breakdownRow} key={i}>
              <dt>
                {item.name}
                {item.qty > 1 ? ` × ${item.qty}` : ''}
              </dt>
              <dd>{fmtCurrency(item.amount)}</dd>
            </div>
          ))}
        </>
      ) : null}

      <div className={`${styles.breakdownRow} ${styles.breakdownTotal}`}>
        <dt>Total · {row.payment ? labelPayment(row.payment) : 'Pay later'}</dt>
        <dd>{fmtCurrency(row.bill)}</dd>
      </div>
      {split ? (
        <p className={styles.breakdownSplit}>
          Cash {fmtCurrency(split.cash)} · Online {fmtCurrency(split.online)}
        </p>
      ) : null}
    </dl>
  );
}

interface DayGroup {
  day: string;
  entries: SessionLog[];
  total: number;
}

function groupByDay(rows: SessionLog[]): DayGroup[] {
  const dayMap = new Map<string, SessionLog[]>();
  for (const r of rows) {
    const list = dayMap.get(r.businessDate) ?? [];
    list.push(r);
    dayMap.set(r.businessDate, list);
  }
  const days: DayGroup[] = [];
  for (const [day, entries] of dayMap) {
    entries.sort((a, b) => b.startTime.toMillis() - a.startTime.toMillis());
    days.push({
      day,
      entries,
      total: entries.reduce((acc, r) => acc + r.bill, 0),
    });
  }
  days.sort((a, b) => (a.day < b.day ? 1 : -1));
  return days;
}
