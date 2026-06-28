import { useMemo, useRef, useState } from 'react';
import { Button, BottomSheet, ConfirmDialog, Input, StampCard, StampPill } from '@/components/ui';
import { useAuthContext } from '@/auth/useAuthContext';
import { useStockItems } from '@/hooks/useStockItems';
import { fmtCurrency, round2 } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import { fileToDownscaledDataUrl } from '@/lib/image';
import {
  addStockType,
  deleteStockType,
  restockItem,
  sellStockStandalone,
  updateStockType,
  type SaleLine,
} from '@/lib/stockActions';
import type { PaymentMethod, StockItem } from '@/lib/schemas';
import styles from './StockPage.module.css';

const LOW_STOCK = 3;

export function StockPage() {
  const auth = useAuthContext();
  const isAdmin = auth.status.state === 'authed' && auth.status.user.role === 'admin';
  const { items, loading } = useStockItems();
  const active = useMemo(() => items.filter((i) => !i.archived), [items]);

  const [selling, setSelling] = useState(false);
  const [editing, setEditing] = useState<StockItem | null>(null);
  const [adding, setAdding] = useState(false);
  const [restocking, setRestocking] = useState<StockItem | null>(null);
  const [pendingDelete, setPendingDelete] = useState<StockItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const lowCount = active.filter((i) => i.quantity <= LOW_STOCK).length;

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
        <div className={styles.headerActions}>
          <Button
            variant="secondary"
            onClick={() => setSelling(true)}
            disabled={active.length === 0}
          >
            Sell
          </Button>
          {isAdmin ? <Button onClick={() => setAdding(true)}>Add snack</Button> : null}
        </div>
      </header>

      {!loading && active.length === 0 ? (
        <p className={styles.empty}>
          {isAdmin
            ? 'No snacks yet. Add one to start tracking inventory.'
            : 'No snacks yet. Ask an admin to add snack types.'}
        </p>
      ) : null}

      <div className={styles.grid}>
        {active.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            isAdmin={isAdmin}
            onRestock={() => setRestocking(item)}
            onEdit={() => setEditing(item)}
            onDelete={() => setPendingDelete(item)}
          />
        ))}
      </div>

      <BottomSheet open={selling} onClose={() => setSelling(false)} title="Sell snacks">
        <SellSheet items={active} onDone={() => setSelling(false)} />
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

      <BottomSheet
        open={restocking != null}
        onClose={() => setRestocking(null)}
        title={restocking ? `Restock · ${restocking.name}` : 'Restock'}
      >
        {restocking ? <RestockSheet item={restocking} onDone={() => setRestocking(null)} /> : null}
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
  onRestock: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

function ItemCard({ item, isAdmin, onRestock, onEdit, onDelete }: ItemCardProps) {
  const tone = item.quantity === 0 ? 'occupied' : item.quantity <= LOW_STOCK ? 'info' : 'available';
  return (
    <StampCard accent="paper" className={styles.card}>
      <div className={styles.cardTop}>
        {item.image ? (
          <img src={item.image} alt="" className={styles.thumb} />
        ) : (
          <div className={styles.thumbFallback} aria-hidden="true">
            🍫
          </div>
        )}
        <div className={styles.cardInfo}>
          <p className={styles.cardName}>{item.name}</p>
          <p className={styles.cardPrice}>
            {fmtCurrency(item.price)}
            {item.unit ? <span className={styles.cardUnit}> · {item.unit}</span> : null}
          </p>
        </div>
        <StampPill tone={tone}>{item.quantity === 0 ? 'Out' : `${item.quantity} left`}</StampPill>
      </div>
      <div className={styles.cardActions}>
        <Button size="sm" variant="secondary" onClick={onRestock}>
          Restock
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
    </StampCard>
  );
}

function RestockSheet({ item, onDone }: { item: StockItem; onDone: () => void }) {
  const [qty, setQty] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const parsed = Number(qty);
  const valid = Number.isInteger(parsed) && parsed > 0;

  async function submit() {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await restockItem(item.id, parsed);
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not restock.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.form}>
      <p className={styles.formNote}>
        On hand now: <strong>{item.quantity}</strong>
      </p>
      <Input
        label="Add quantity"
        value={qty}
        inputMode="numeric"
        onChange={(e) => setQty(e.target.value)}
        error={qty !== '' && !valid ? 'Enter a whole number' : undefined}
      />
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.formActions}>
        <Button variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={() => void submit()} disabled={!valid || busy}>
          {busy ? 'Saving…' : `Add ${valid ? parsed : ''}`}
        </Button>
      </div>
    </div>
  );
}

function SellSheet({ items, onDone }: { items: StockItem[]; onDone: () => void }) {
  const [qtys, setQtys] = useState<Record<string, number>>({});
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [cash, setCash] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const lines: SaleLine[] = items
    .map((item) => ({ item, qty: qtys[item.id] ?? 0 }))
    .filter((l) => l.qty > 0);
  const total = round2(lines.reduce((acc, l) => acc + l.item.price * l.qty, 0));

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
      <ul className={styles.sellList}>
        {items.map((item) => {
          const qty = qtys[item.id] ?? 0;
          return (
            <li key={item.id} className={styles.sellRow}>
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

function StockTypeForm({ item, onDone }: { item: StockItem | null; onDone: () => void }) {
  const [name, setName] = useState(item?.name ?? '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [unit, setUnit] = useState(item?.unit ?? '');
  const [image, setImage] = useState<string | undefined>(item?.image);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const parsedPrice = Number(price);
  const valid = name.trim().length > 0 && Number.isFinite(parsedPrice) && parsedPrice > 0;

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
          ...(image !== undefined ? { image } : {}),
          ...(unit.trim() ? { unit: unit.trim() } : {}),
        });
      } else {
        await addStockType({
          name: name.trim(),
          price: parsedPrice,
          ...(image ? { image } : {}),
          ...(unit.trim() ? { unit: unit.trim() } : {}),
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
          label="Price (₹)"
          value={price}
          inputMode="decimal"
          onChange={(e) => setPrice(e.target.value)}
        />
        <Input
          label="Unit (optional)"
          placeholder="bottle"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
        />
      </div>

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
