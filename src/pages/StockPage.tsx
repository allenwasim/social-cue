import { inventoryRows, LOW_STOCK, stockLoss, stockProfit } from '@/lib/stockReporting';
import { downloadXlsx } from '@/lib/exportXlsx';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { EditBillingSheet } from '@/components/modals/EditBillingSheet';
import { updateAccountBilling, updateSessionLogBilling } from '@/lib/sessionActions';
import { useReadOnly } from '@/hooks/useReadOnly';
import { useMemo, useRef, useState } from 'react';
import { format } from 'date-fns';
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
import { useStockItems } from '@/hooks/useStockItems';
import { usePagedRows } from '@/hooks/usePagedRows';
import { fmtCurrency, round2 } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import { presetRange } from '@/lib/dateRange';
import { fileToDownscaledDataUrl } from '@/lib/image';
import {
  addStockType,
  adjustStockQuantity,
  deleteStockMovement,
  deleteStockType,
  recordStockLoss,
  restockMany,
  sellStockStandalone,
  updateStockMovement,
  updateStockType,
  type SaleLine,
} from '@/lib/stockActions';
import {
  stockMovementSchema,
  type PaymentMethod,
  type StockItem,
  type StockMovement,
} from '@/lib/schemas';
import styles from './StockPage.module.css';

export function StockPage() {
  const readOnly = useReadOnly();
  const auth = useAuthContext();
  const isAdmin = auth.status.state === 'authed' && auth.status.user.role === 'admin';
  const { items, loading } = useStockItems();
  const [search, setSearch] = useState('');
  const active = useMemo(() => items.filter((i) => !i.archived), [items]);

  const [tab, setTab] = useState<'history' | 'inventory'>('history');
  const [historyRevision, setHistoryRevision] = useState(0);
  const [selling, setSelling] = useState(false);
  const [restocking, setRestocking] = useState(false);
  const [recordingLoss, setRecordingLoss] = useState(false);
  const [editing, setEditing] = useState<StockItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<StockItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const lowCount = active.filter((i) => i.quantity <= LOW_STOCK).length;

  // A stock-take sheet: every snack on the shelf, whatever the search box says.
  function exportInventory() {
    const stamp = format(new Date(), 'yyyy-MM-dd_HHmm');
    downloadXlsx(inventoryRows(active), `stock-inventory_${stamp}.xlsx`, 'Inventory');
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteStockType(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Stock</h1>
          <p className={styles.lede}>
            {loading
              ? 'Loading…'
              : `${active.length} snack${active.length === 1 ? '' : 's'}${
                  lowCount > 0 ? ` · ${lowCount} low` : ''
                }.`}
          </p>
        </div>
        <div className={styles.headerActions} hidden={readOnly}>
          <Button
            variant="secondary"
            onClick={() => setRestocking(true)}
            disabled={active.length === 0}
          >
            Restock
          </Button>
          <Button
            variant="secondary"
            onClick={() => setSelling(true)}
            disabled={active.length === 0}
          >
            Sell
          </Button>
          <Button
            variant="secondary"
            onClick={() => setRecordingLoss(true)}
            disabled={!active.some((item) => item.quantity > 0)}
          >
            Record loss
          </Button>
          <Button onClick={() => setAdding(true)}>Add snack</Button>
        </div>
      </header>

      <div className={styles.tabs} role="tablist" aria-label="Stock view">
        {(['history', 'inventory'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={`${styles.tab} ${tab === t ? styles.tabActive : ''}`}
            onClick={() => setTab(t)}
          >
            {t === 'history' ? 'History' : 'Inventory'}
          </button>
        ))}
      </div>
      <Input
        label="Search stock"
        type="search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <div hidden={tab !== 'history'}>
        <StockHistory key={historyRevision} isAdmin={isAdmin} items={items} search={search} />
      </div>
      {tab === 'inventory' ? (
        <>
          <div className={styles.inventoryBar}>
            <Button
              variant="secondary"
              onClick={exportInventory}
              disabled={loading || active.length === 0}
            >
              Export .xlsx
            </Button>
          </div>
          {!loading && active.length === 0 ? (
            <p className={styles.empty}>No snacks yet. Add one to start tracking inventory.</p>
          ) : null}
          {active.length > 0 &&
          !active.some((item) => item.name.toLowerCase().includes(search.trim().toLowerCase())) ? (
            <p className={styles.empty}>No stock matches your search.</p>
          ) : null}
          <div className={styles.grid}>
            {active
              .filter((item) => item.name.toLowerCase().includes(search.trim().toLowerCase()))
              .map((item) => (
                <ItemCard
                  key={item.id}
                  item={item}
                  isAdmin={isAdmin}
                  onEdit={() => {
                    if (!readOnly) setEditing(item);
                  }}
                  onDelete={() => setPendingDelete(item)}
                />
              ))}
          </div>
        </>
      ) : null}

      <BottomSheet open={selling} onClose={() => setSelling(false)} title="Sell snacks">
        <SellSheet
          items={active}
          onDone={() => {
            setSelling(false);
            setHistoryRevision((v) => v + 1);
          }}
        />
      </BottomSheet>

      <BottomSheet open={restocking} onClose={() => setRestocking(false)} title="Restock">
        <RestockSheet
          items={active}
          onDone={() => {
            setRestocking(false);
            setHistoryRevision((v) => v + 1);
          }}
        />
      </BottomSheet>

      <BottomSheet
        open={recordingLoss}
        onClose={() => setRecordingLoss(false)}
        title="Record stock loss"
      >
        <LossSheet
          items={active.filter((item) => item.quantity > 0)}
          onDone={() => {
            setRecordingLoss(false);
            setHistoryRevision((v) => v + 1);
          }}
        />
      </BottomSheet>

      <BottomSheet
        open={adding || editing != null}
        onClose={() => {
          setAdding(false);
          setEditing(null);
        }}
        title={editing ? 'Edit snack' : 'Add snack'}
      >
        <StockTypeForm
          item={editing}
          onDone={() => {
            setAdding(false);
            setEditing(null);
          }}
        />
      </BottomSheet>

      <ConfirmDialog
        open={pendingDelete != null}
        title="Delete this snack?"
        body={
          pendingDelete ? (
            <>
              Remove <strong>{pendingDelete.name}</strong> from the catalogue. Past sales stay in
              analytics. Consider archiving instead if you might sell it again.
            </>
          ) : null
        }
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

interface ItemCardProps {
  item: StockItem;
  isAdmin: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

function ItemCard({ item, isAdmin, onEdit, onDelete }: ItemCardProps) {
  const readOnly = useReadOnly();
  const tone = item.quantity === 0 ? 'occupied' : item.quantity <= LOW_STOCK ? 'info' : 'available';
  return (
    <StampCard accent="paper" className={styles.card}>
      <div className={styles.cardTop}>
        <Thumb item={item} />
        <div className={styles.cardInfo}>
          <p className={styles.cardName}>{item.name}</p>
          <p className={styles.cardPrice}>{fmtCurrency(item.price)}</p>
        </div>
        <StampPill tone={tone}>{item.quantity === 0 ? 'Out' : `${item.quantity} left`}</StampPill>
      </div>
      <div className={styles.cardActions} hidden={readOnly}>
        <Button size="sm" variant="ghost" onClick={onEdit}>
          Edit
        </Button>
        {isAdmin ? (
          <Button size="sm" variant="ghost" onClick={onDelete}>
            Delete
          </Button>
        ) : null}
      </div>
    </StampCard>
  );
}

function Thumb({ item, size }: { item: StockItem; size?: 'sm' }) {
  const cls = size === 'sm' ? styles.thumbSm : styles.thumb;
  const fb = size === 'sm' ? styles.thumbFallbackSm : styles.thumbFallback;
  return item.image ? (
    <img src={item.image} alt="" className={cls} />
  ) : (
    <div className={fb} aria-hidden="true">
      🍫
    </div>
  );
}

function RestockSheet({ items, onDone }: { items: StockItem[]; onDone: () => void }) {
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = items
    .map((item) => ({ item, qty: Number.parseInt(qtys[item.id] ?? '', 10) }))
    .filter((l) => Number.isInteger(l.qty) && l.qty > 0);

  async function submit() {
    if (lines.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      await restockMany(lines);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restock.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.form}>
      <p className={styles.formNote}>Enter how many units to add to each snack.</p>
      <ul className={styles.sellList}>
        {items.map((item) => (
          <li key={item.id} className={styles.sellRow}>
            <Thumb item={item} size="sm" />
            <span className={styles.sellName}>
              {item.name}
              <span className={styles.sellMeta}>{item.quantity} on hand</span>
            </span>
            <Input
              inputMode="numeric"
              placeholder="0"
              value={qtys[item.id] ?? ''}
              onChange={(e) => setQtys((p) => ({ ...p, [item.id]: e.target.value }))}
              className={styles.qtyInput}
            />
          </li>
        ))}
      </ul>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.formActions}>
        <Button variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={() => void submit()} disabled={lines.length === 0 || busy}>
          {busy ? 'Saving…' : `Restock ${lines.length || ''}`}
        </Button>
      </div>
    </div>
  );
}

/** Snacks taken off the shelf and never billed, booked at purchase value. */
function LossSheet({ items, onDone }: { items: StockItem[]; onDone: () => void }) {
  const [qtys, setQtys] = useState<Record<string, string>>({});
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines = items
    .map((item) => ({ item, qty: Number.parseInt(qtys[item.id] ?? '', 10) }))
    .filter((l) => Number.isInteger(l.qty) && l.qty > 0);
  const overCount = lines.find((l) => l.qty > l.item.quantity);
  const value = round2(lines.reduce((sum, l) => sum + (l.item.cost ?? 0) * l.qty, 0));
  const uncosted = lines.filter((l) => l.item.cost == null);

  async function submit() {
    if (lines.length === 0 || overCount) return;
    setBusy(true);
    setError(null);
    try {
      await recordStockLoss(lines, note);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record the loss.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.form}>
      <p className={styles.formNote}>
        For snacks that left the shelf but never reached a bill. They come off the shelf count and
        are valued at their purchase value.
      </p>
      <ul className={styles.sellList}>
        {items.map((item) => (
          <li key={item.id} className={styles.sellRow}>
            <Thumb item={item} size="sm" />
            <span className={styles.sellName}>
              {item.name}
              <span className={styles.sellMeta}>
                {item.quantity} on hand ·{' '}
                {item.cost != null ? `${fmtCurrency(item.cost)} each` : 'no purchase value'}
              </span>
            </span>
            <Input
              inputMode="numeric"
              placeholder="0"
              aria-label={`${item.name} units lost`}
              value={qtys[item.id] ?? ''}
              onChange={(e) => setQtys((p) => ({ ...p, [item.id]: e.target.value }))}
              className={styles.qtyInput}
            />
          </li>
        ))}
      </ul>
      <Input
        label="What happened (optional)"
        placeholder="e.g. Pool 2 took two sodas, not on the bill"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      {overCount ? (
        <p className={styles.error} role="alert">
          Only {overCount.item.quantity} × {overCount.item.name} on the shelf count.
        </p>
      ) : null}
      {uncosted.length > 0 ? (
        <p className={styles.formNote}>
          {uncosted.map((l) => l.item.name).join(', ')} {uncosted.length === 1 ? 'has' : 'have'} no
          purchase value, so {uncosted.length === 1 ? 'it counts' : 'they count'} in units only. Add
          one in Inventory to value it.
        </p>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.formActions}>
        <Button variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        <Button
          onClick={() => void submit()}
          disabled={lines.length === 0 || overCount != null || busy}
        >
          {busy ? 'Saving…' : `Record loss · ${fmtCurrency(value)}`}
        </Button>
      </div>
    </div>
  );
}

function SellSheet({ items, onDone }: { items: StockItem[]; onDone: () => void }) {
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [query, setQuery] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [cash, setCash] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines: SaleLine[] = items
    .map((item) => ({ item, qty: qtys[item.id] ?? 0 }))
    .filter((l) => l.qty > 0);
  const total = round2(lines.reduce((acc, l) => acc + l.item.price * l.qty, 0));
  // Search only narrows the list; quantities picked under an earlier search
  // stay in the cart and in the total.
  const q = query.trim().toLowerCase();
  const shown = q ? items.filter((item) => item.name.toLowerCase().includes(q)) : items;

  const parsedCash = Number(cash);
  const onlineAmount = round2(total - (parsedCash || 0));
  const mixedValid =
    payment !== 'mixed' || (Number.isFinite(parsedCash) && parsedCash >= 0 && parsedCash <= total);

  function setQty(id: string, max: number, next: number) {
    setQtys((prev) => ({ ...prev, [id]: Math.max(0, Math.min(max, next)) }));
  }

  async function submit() {
    if (lines.length === 0 || !mixedValid) return;
    setBusy(true);
    setError(null);
    try {
      await sellStockStandalone({
        lines,
        payment,
        ...(payment === 'mixed' ? { cashAmount: round2(parsedCash || 0), onlineAmount } : {}),
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record the sale.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.form}>
      <Input
        label="Search snacks"
        type="search"
        placeholder="Search snacks…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {shown.length === 0 ? (
        <p className={styles.empty}>No snacks match “{query.trim()}”.</p>
      ) : null}
      <ul className={styles.sellList}>
        {shown.map((item) => {
          const qty = qtys[item.id] ?? 0;
          return (
            <li key={item.id} className={styles.sellRow}>
              <Thumb item={item} size="sm" />
              <span className={styles.sellName}>
                {item.name}
                <span className={styles.sellMeta}>
                  {fmtCurrency(item.price)} · {item.quantity} left
                </span>
              </span>
              <div className={styles.stepper}>
                <button
                  type="button"
                  onClick={() => setQty(item.id, item.quantity, qty - 1)}
                  disabled={qty === 0}
                  aria-label={`Remove one ${item.name}`}
                >
                  −
                </button>
                <span className={styles.stepperValue}>{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty(item.id, item.quantity, qty + 1)}
                  disabled={qty >= item.quantity}
                  aria-label={`Add one ${item.name}`}
                >
                  +
                </button>
              </div>
            </li>
          );
        })}
      </ul>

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
      {payment === 'mixed' ? (
        <div className={styles.mixedRow}>
          <Input
            label="Cash (₹)"
            value={cash}
            inputMode="decimal"
            onChange={(e) => setCash(e.target.value)}
            error={mixedValid ? undefined : 'Between 0 and total'}
          />
          <Input label="Online (₹)" value={mixedValid ? String(onlineAmount) : '—'} readOnly />
        </div>
      ) : null}

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.formActions}>
        <Button variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={() => void submit()} disabled={lines.length === 0 || !mixedValid || busy}>
          {busy ? 'Saving…' : `Sell · ${fmtCurrency(total)}`}
        </Button>
      </div>
    </div>
  );
}

function StockHistory({
  isAdmin,
  items,
  search,
}: {
  isAdmin: boolean;
  items: StockItem[];
  search: string;
}) {
  const [range, setRange] = useState(() => presetRange('month'));
  const [pendingDelete, setPendingDelete] = useState<StockMovement | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteNotice, setDeleteNotice] = useState<string | null>(null);
  const [editingMove, setEditingMove] = useState<StockMovement | null>(null);
  const costById = useMemo(() => new Map(items.map((i) => [i.id, i.cost])), [items]);
  const totalStockValue = useMemo(
    () =>
      round2(
        items
          .filter((item) => !item.archived)
          .reduce((total, item) => total + item.price * item.quantity, 0),
      ),
    [items],
  );
  const hasActiveInventory = items.some((item) => !item.archived);
  const { rows, loading, loadingMore, hasMore, total, error, skipped, loadMore, loadAll, refresh } =
    usePagedRows<StockMovement>({
      collectionPath: 'stockMovements',
      parse: (id, data) => {
        const parsed = stockMovementSchema.safeParse({ ...data, id });
        return parsed.success ? parsed.data : undefined;
      },
      range,
      // Revenue / profit / units below are range figures — load the range.
      fetchAll: true,
      fetchAllPageSize: 250,
    });
  const sales = useMemo(
    () =>
      rows.filter(
        (r) => r.type === 'sale' && r.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [rows, search],
  );
  const grouped = useMemo(() => groupByDay(sales), [sales]);
  const totals = useMemo(() => stockProfit(sales, costById), [sales, costById]);
  const losses = useMemo(
    () =>
      rows.filter(
        (r) => r.type === 'loss' && r.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [rows, search],
  );
  const lossGroups = useMemo(() => groupByDay(losses), [losses]);
  const lossTotals = useMemo(() => stockLoss(losses, costById), [losses, costById]);

  // Per-snack profit so the operator can identify which stock actually earns.
  const byItem = useMemo(() => {
    const m = new Map<
      string,
      { id: string; name: string; units: number; revenue: number; profit: number }
    >();
    for (const r of sales) {
      const acc = m.get(r.stockItemId) ?? {
        id: r.stockItemId,
        name: r.name,
        units: 0,
        revenue: 0,
        profit: 0,
      };
      const amount = r.amount ?? (r.unitPrice ?? 0) * r.qty;
      acc.units += r.qty;
      acc.revenue += amount;
      const cost = r.unitCost ?? costById.get(r.stockItemId);
      if (cost != null) acc.profit += amount - cost * r.qty;
      m.set(r.stockItemId, acc);
    }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [sales, costById]);

  return (
    <section className={styles.history}>
      <DateRangeFilter value={range} onChange={setRange} />
      {loading ? (
        <p role="status" className={styles.rangeNote}>
          {rows.length ? `${rows.length} entries loaded · completing totals…` : 'Loading sales…'}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className={styles.error}>
          Could not load all stock history.{' '}
          <Button variant="ghost" onClick={refresh}>
            Retry
          </Button>
        </p>
      ) : null}
      {skipped > 0 ? (
        <p role="alert" className={styles.rangeNote}>
          {skipped} stock records could not be read; totals exclude them.
        </p>
      ) : null}
      {sales.some((r) => r.unitCost == null) ? (
        <p className={styles.rangeNote}>
          Older sales have no saved purchase cost; their profit uses the current purchase value as
          an estimate. Missing costs are excluded from profit.
        </p>
      ) : null}

      {totals.unknownUnits > 0 ? (
        <p className={styles.rangeNote}>
          {totals.unknownUnits} sold units have no purchase cost; profit and cost totals exclude
          those units.
        </p>
      ) : null}
      {total != null && total > rows.length ? (
        <p className={styles.rangeNote}>
          Showing the latest {rows.length} of {total} entries — figures below cover what is loaded.
        </p>
      ) : null}

      {sales.length > 0 || hasActiveInventory ? (
        <div className={styles.historySummary}>
          <StampCard accent="green" className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Snack revenue</p>
            <p className={styles.summaryValue}>
              {loading || error ? '—' : fmtCurrency(totals.revenue)}
            </p>
          </StampCard>
          <StampCard accent="red" className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Stock expense (cost of units sold)</p>
            <p className={styles.summaryValue}>
              {loading || error
                ? '—'
                : fmtCurrency(
                    sales.reduce(
                      (sum, r) => sum + (r.unitCost ?? costById.get(r.stockItemId) ?? 0) * r.qty,
                      0,
                    ),
                  )}
            </p>
          </StampCard>
          <StampCard accent="orange" className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Profit</p>
            <p className={styles.summaryValue}>
              {loading || error ? '—' : fmtCurrency(totals.profit)}
            </p>
          </StampCard>
          <StampCard accent="yellow" className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Stock loss (purchase value)</p>
            <p className={styles.summaryValue}>
              {loading || error ? '—' : fmtCurrency(lossTotals.value)}
            </p>
          </StampCard>
        </div>
      ) : null}
      {lossTotals.unknownUnits > 0 ? (
        <p className={styles.rangeNote}>
          {lossTotals.unknownUnits} lost {lossTotals.unknownUnits === 1 ? 'unit has' : 'units have'}{' '}
          no purchase value, so the loss total leaves{' '}
          {lossTotals.unknownUnits === 1 ? 'it' : 'them'} out.
        </p>
      ) : null}

      <details className={styles.disclosure}>
        <summary>Stock details & profit by snack</summary>
        <div className={styles.historySummary}>
          {' '}
          <StampCard accent="red" className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Restock expense (known costs)</p>
            <p className={styles.summaryValue}>
              {loading || error
                ? '—'
                : fmtCurrency(
                    rows
                      .filter((r) => r.type === 'restock')
                      .reduce(
                        (sum, r) => sum + (r.unitCost ?? costById.get(r.stockItemId) ?? 0) * r.qty,
                        0,
                      ),
                  )}
            </p>
          </StampCard>
          <StampCard accent="yellow" className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Units sold</p>
            <p className={styles.summaryValue}>{loading || error ? '—' : totals.units}</p>
          </StampCard>
          <StampCard accent="purple" className={styles.summaryCard}>
            <p className={styles.summaryLabel}>Total stock value</p>
            <p className={styles.summaryValue}>{fmtCurrency(totalStockValue)}</p>
          </StampCard>
        </div>
        {byItem.length > 0 ? (
          <StampCard accent="paper" className={styles.byItem}>
            <p className={styles.byItemHeading}>Profit by snack</p>
            <ul className={styles.byItemList}>
              {byItem.map((it) => (
                <li key={it.id} className={styles.byItemRow}>
                  <span className={styles.byItemName}>{it.name}</span>
                  <span className={styles.byItemUnits}>{it.units} sold</span>
                  <span
                    className={styles.byItemProfit}
                    data-positive={it.profit > 0}
                    data-negative={it.profit < 0}
                  >
                    {fmtCurrency(it.profit)}
                  </span>
                </li>
              ))}
            </ul>
          </StampCard>
        ) : null}
      </details>
      <h2 className={styles.sectionHeading}>Sales</h2>
      {!loading && !error && sales.length === 0 ? (
        <p className={styles.empty}>No snack sales in this range.</p>
      ) : null}

      {grouped.map((group) => (
        <HistoryDay
          key={group.day}
          group={group}
          partial={loading || hasMore}
          isAdmin={isAdmin}
          onEdit={setEditingMove}
          onDelete={setPendingDelete}
        />
      ))}

      {lossGroups.length > 0 ? (
        <>
          <h2 className={styles.sectionHeading}>Stock losses</h2>
          {lossGroups.map((group) => (
            <HistoryDay
              key={group.day}
              group={group}
              partial={loading || hasMore}
              isAdmin={isAdmin}
              onEdit={setEditingMove}
              onDelete={setPendingDelete}
            />
          ))}
        </>
      ) : null}

      {deleteNotice ? (
        <p className={styles.error} role="alert">
          {deleteNotice}
        </p>
      ) : null}

      <ConfirmDialog
        open={pendingDelete != null}
        title="Delete this stock entry?"
        body={
          pendingDelete?.type === 'loss' ? (
            <>
              Remove the <strong>{pendingDelete.name}</strong> loss of {pendingDelete.qty}{' '}
              {pendingDelete.qty === 1 ? 'unit' : 'units'}. They go back on the shelf count.
            </>
          ) : pendingDelete ? (
            <>
              Remove the <strong>{pendingDelete.name}</strong> entry (
              {fmtCurrency(pendingDelete.amount ?? 0)}) and reverse it everywhere: units return to
              the shelf, sold tallies walk back, and the earning comes off the linked bill and
              accounts entry.
            </>
          ) : null
        }
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />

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

      {editingMove ? (
        <EditMovementSheet
          movement={editingMove}
          onClose={() => {
            setEditingMove(null);
            refresh();
          }}
        />
      ) : null}
    </section>
  );

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteNotice(null);
    try {
      const { ledgerUpdated } = await deleteStockMovement(pendingDelete);
      if (!ledgerUpdated) {
        setDeleteNotice(
          'Entry reversed — but it predates ledger linking, so correct the matching Accounts row manually.',
        );
      }
      setPendingDelete(null);
      refresh();
    } catch (err) {
      setDeleteNotice(err instanceof Error ? err.message : 'Could not delete the entry.');
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }
}

/** One business day of sales or losses in the stock history. */
function HistoryDay({
  group,
  partial,
  isAdmin,
  onEdit,
  onDelete,
}: {
  group: DayGroup;
  /** True while the range is still loading, so the day total may grow. */
  partial: boolean;
  isAdmin: boolean;
  onEdit: (movement: StockMovement) => void;
  onDelete: (movement: StockMovement) => void;
}) {
  return (
    <div className={styles.historyDay}>
      <header className={styles.historyDayHeader}>
        <h3>{format(new Date(group.day), 'EEE, d MMM yyyy')}</h3>
        <span className={styles.historyDayTotal}>
          {partial ? 'Loaded · ' : ''}
          {fmtCurrency(group.total)}
        </span>
      </header>
      <ul className={styles.historyList}>
        {group.entries.map((r) => (
          <li key={r.id}>
            <StampCard accent="paper" padded={false} className={styles.histEntry}>
              <div className={styles.histBody}>
                <div className={styles.histLead}>
                  <p className={styles.histName}>
                    <strong>{r.name}</strong>
                    {r.qty > 1 ? <span className={styles.histQty}> × {r.qty}</span> : null}
                  </p>
                  <p className={styles.histMeta}>
                    {format(r.createdAt.toDate(), 'h:mm a')} ·{' '}
                    {r.type === 'loss'
                      ? (r.note ?? 'Not billed')
                      : `${r.source === 'session' ? 'Session' : 'Counter'}${
                          r.payment ? ` · ${labelPayment(r.payment)}` : ''
                        }`}
                  </p>
                </div>
                <div className={styles.histRight}>
                  {r.type === 'loss' ? (
                    <StampPill tone={r.amount != null ? 'occupied' : 'neutral'}>
                      {r.amount != null ? `− ${fmtCurrency(r.amount)}` : 'No purchase value'}
                    </StampPill>
                  ) : (
                    <StampPill tone="available">+ {fmtCurrency(r.amount ?? 0)}</StampPill>
                  )}
                  {isAdmin ? (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => onEdit(r)}>
                        Edit
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => onDelete(r)}>
                        Delete
                      </Button>
                    </>
                  ) : null}
                </div>
              </div>
            </StampCard>
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * Admin correction of a stock-history line. The change ripples everywhere it
 * is felt: on-hand count, sold tally, and — for sales — the linked session
 * bill / accounts row (see {@link updateStockMovement}).
 */
function EditMovementSheet({
  movement,
  onClose,
}: {
  movement: StockMovement;
  onClose: () => void;
}) {
  const [qty, setQty] = useState(String(movement.qty));
  const [amount, setAmount] = useState(movement.amount != null ? String(movement.amount) : '');
  const [amountTouched, setAmountTouched] = useState(false);
  const [billEdit, setBillEdit] = useState<{
    amount: number;
    payment: PaymentMethod;
    cash?: number;
    pending: boolean;
  } | null>(null);
  async function openBill() {
    setBusy(true);
    setError(null);
    try {
      const id = movement.sessionLogId ?? movement.accountId;
      if (!id) throw new Error('This older sale has no linked bill. Edit its payment in Accounts.');
      const snap = await getDoc(doc(db, movement.sessionLogId ? 'sessionLog' : 'accounts', id));
      if (!snap.exists()) throw new Error('Linked bill no longer exists.');
      const data = snap.data() as {
        bill?: number;
        amount?: number;
        payment?: PaymentMethod;
        cashAmount?: number;
        pending?: boolean;
      };
      setBillEdit({
        amount: data.bill ?? data.amount ?? 0,
        payment: data.payment ?? 'cash',
        ...(data.cashAmount != null ? { cash: data.cashAmount } : {}),
        pending: data.pending ?? false,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load bill');
    } finally {
      setBusy(false);
    }
  }
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsedQty = Number(qty);
  const qtyValid = Number.isInteger(parsedQty) && parsedQty > 0;
  const isLoss = movement.type === 'loss';
  // A sale's amount follows qty × unit price until the admin types their own;
  // a loss is always qty × its saved purchase value.
  const unitValue = isLoss ? movement.unitCost : movement.unitPrice;
  const derivedAmount =
    (isLoss || !amountTouched) && unitValue != null && qtyValid
      ? String(round2(unitValue * parsedQty))
      : amount;
  const parsedAmount = derivedAmount.trim() === '' ? undefined : Number(derivedAmount);
  const amountValid =
    parsedAmount === undefined || (Number.isFinite(parsedAmount) && parsedAmount >= 0);

  async function save() {
    if (!qtyValid || !amountValid) return;
    setBusy(true);
    setError(null);
    try {
      const { ledgerUpdated } = await updateStockMovement(movement, {
        qty: parsedQty,
        ...(parsedAmount !== undefined ? { amount: parsedAmount } : {}),
      });
      if (!ledgerUpdated) {
        setError(
          'Saved — but this entry predates ledger linking, so correct the matching Accounts row manually.',
        );
        return;
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the change.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <BottomSheet open onClose={onClose} title={`Edit entry · ${movement.name}`}>
        <div className={styles.form}>
          <Input
            label="Quantity (units)"
            value={qty}
            inputMode="numeric"
            autoFocus
            onChange={(e) => setQty(e.target.value)}
            error={qtyValid ? undefined : 'Enter a whole number above zero'}
          />
          {movement.amount != null && !isLoss ? (
            <Input
              label="Amount (₹)"
              value={derivedAmount}
              inputMode="decimal"
              onChange={(e) => {
                setAmountTouched(true);
                setAmount(e.target.value);
              }}
              error={amountValid ? undefined : 'Enter a non-negative number'}
            />
          ) : null}
          {isLoss ? (
            <p className={styles.formNote}>
              The shelf count follows the new quantity
              {movement.unitCost != null
                ? `, and the loss is revalued at ${fmtCurrency(movement.unitCost)} each.`
                : '.'}
            </p>
          ) : (
            <p className={styles.formNote}>
              The correction ripples: shelf count and sold tallies adjust, and for sales the linked
              bill and accounts entry follow the new amount.
            </p>
          )}
          {movement.type === 'sale' ? (
            <Button variant="secondary" disabled={busy} onClick={() => void openBill()}>
              Edit linked bill / payment
            </Button>
          ) : null}
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
          <div className={styles.formActions}>
            <Button variant="ghost" onClick={onClose} disabled={busy}>
              Cancel
            </Button>
            <Button onClick={() => void save()} disabled={!qtyValid || !amountValid || busy}>
              {busy ? 'Saving…' : 'Save'}
            </Button>
          </div>
        </div>
      </BottomSheet>
      {billEdit ? (
        <EditBillingSheet
          title="Edit linked bill / payment"
          currentAmount={billEdit.amount}
          currentPayment={billEdit.payment}
          currentCash={billEdit.cash}
          pending={billEdit.pending}
          onClose={() => setBillEdit(null)}
          onSave={async (patch) => {
            if (movement.sessionLogId) await updateSessionLogBilling(movement.sessionLogId, patch);
            else if (movement.accountId)
              await updateAccountBilling({ id: movement.accountId }, patch);
            setBillEdit(null);
            onClose();
          }}
        />
      ) : null}
    </>
  );
}

interface DayGroup {
  day: string;
  entries: StockMovement[];
  total: number;
}

function groupByDay(rows: StockMovement[]): DayGroup[] {
  const byDay = new Map<string, StockMovement[]>();
  for (const r of rows) {
    const list = byDay.get(r.businessDate) ?? [];
    list.push(r);
    byDay.set(r.businessDate, list);
  }
  const groups: DayGroup[] = [];
  for (const [day, entries] of byDay) {
    groups.push({ day, entries, total: entries.reduce((a, r) => a + (r.amount ?? 0), 0) });
  }
  groups.sort((a, b) => (a.day < b.day ? 1 : -1));
  return groups;
}

function StockTypeForm({ item, onDone }: { item: StockItem | null; onDone: () => void }) {
  const [name, setName] = useState(item?.name ?? '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [cost, setCost] = useState(item?.cost != null ? String(item.cost) : '');
  const [quantity, setQuantity] = useState(item ? String(item.quantity) : '');
  const [image, setImage] = useState<string | undefined>(item?.image);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsedPrice = Number(price);
  const parsedCost = cost.trim() === '' ? undefined : Number(cost);
  const costValid = parsedCost === undefined || (Number.isFinite(parsedCost) && parsedCost >= 0);
  const parsedQuantity = quantity.trim() === '' ? undefined : Number(quantity);
  const quantityValid =
    item == null ||
    parsedQuantity === undefined ||
    (Number.isInteger(parsedQuantity) && parsedQuantity >= 0);
  const valid =
    name.trim().length > 0 &&
    Number.isFinite(parsedPrice) &&
    parsedPrice > 0 &&
    costValid &&
    quantityValid;

  async function onFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      setImage(await fileToDownscaledDataUrl(file));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that image.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function submit() {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      if (item) {
        await updateStockType(item.id, {
          name: name.trim(),
          price: parsedPrice,
          ...(parsedCost !== undefined ? { cost: parsedCost } : {}),
          ...(image !== undefined ? { image } : {}),
        });
        // Correcting the shelf count writes a signed adjust movement so the
        // ledger explains the jump.
        if (parsedQuantity !== undefined && parsedQuantity !== item.quantity) {
          await adjustStockQuantity(item.id, parsedQuantity);
        }
      } else {
        await addStockType({
          name: name.trim(),
          price: parsedPrice,
          ...(parsedCost !== undefined ? { cost: parsedCost } : {}),
          ...(image ? { image } : {}),
        });
      }
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.form}>
      <Input
        label="Name"
        placeholder="e.g. Pepsi 500 ml"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div className={styles.formGrid}>
        <Input
          label="Selling price (₹)"
          value={price}
          inputMode="decimal"
          onChange={(e) => setPrice(e.target.value)}
        />
        <Input
          label="Purchase value (₹)"
          placeholder="cost"
          value={cost}
          inputMode="decimal"
          onChange={(e) => setCost(e.target.value)}
          error={costValid ? undefined : 'Enter a non-negative number'}
        />
      </div>
      {item ? (
        <Input
          label="In stock (units)"
          value={quantity}
          inputMode="numeric"
          onChange={(e) => setQuantity(e.target.value)}
          error={quantityValid ? undefined : 'Enter a whole number'}
        />
      ) : null}

      <div className={styles.imageField}>
        {image ? <img src={image} alt="" className={styles.imagePreview} /> : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className={styles.fileInput}
          onChange={(e) => void onFile(e.target.files)}
        />
        {image ? (
          <Button size="sm" variant="ghost" onClick={() => setImage(undefined)}>
            Remove image
          </Button>
        ) : null}
        {uploading ? <span className={styles.formNote}>Optimising…</span> : null}
      </div>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.formActions}>
        <Button variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={() => void submit()} disabled={!valid || busy || uploading}>
          {busy ? 'Saving…' : item ? 'Save' : 'Add snack'}
        </Button>
      </div>
    </div>
  );
}
