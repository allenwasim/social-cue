import { useState } from 'react';
import { Button, Input } from '@/components/ui';
import { fmtCurrency } from '@/lib/billing';
import type { ExtrasItem, StockItem } from '@/lib/schemas';
import styles from './ExtrasPanel.module.css';

interface ExtrasPanelProps {
  items: ExtrasItem[];
  stockItems: StockItem[];
  onAdd: (item: { name: string; amount: number }) => Promise<void>;
  onAddStock: (item: StockItem) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  disabled?: boolean;
}

export function ExtrasPanel({
  items,
  stockItems,
  onAdd,
  onAddStock,
  onRemove,
  disabled,
}: ExtrasPanelProps) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  async function submit() {
    const parsedAmount = Number(amount);
    if (!name.trim() || !Number.isFinite(parsedAmount) || parsedAmount <= 0) return;
    setBusy(true);
    try {
      await onAdd({ name: name.trim(), amount: parsedAmount });
      setName('');
      setAmount('');
    } finally {
      setBusy(false);
    }
  }

  async function addStock(item: StockItem) {
    setAdding(item.id);
    try {
      await onAddStock(item);
    } finally {
      setAdding(null);
    }
  }

  const sellable = stockItems.filter((s) => !s.archived);

  return (
    <section className={styles.panel}>
      <h3 className={styles.heading}>Extras</h3>

      {sellable.length > 0 ? (
        <div className={styles.stockGrid}>
          {sellable.map((s) => (
            <button
              key={s.id}
              type="button"
              className={styles.stockChip}
              onClick={() => void addStock(s)}
              disabled={Boolean(disabled) || s.quantity === 0 || adding === s.id}
              title={s.quantity === 0 ? 'Out of stock' : `Add ${s.name}`}
            >
              {s.image ? (
                <img src={s.image} alt="" className={styles.stockThumb} />
              ) : (
                <span className={styles.stockThumbFallback} aria-hidden="true">
                  🍫
                </span>
              )}
              <span className={styles.stockName}>{s.name}</span>
              <span className={styles.stockMeta}>
                {fmtCurrency(s.price)} · {s.quantity === 0 ? 'out' : `${s.quantity} left`}
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className={styles.empty}>No extras yet.</p>
      ) : (
        <ul className={styles.list}>
          {items.map((item) => (
            <li key={item.id} className={styles.row}>
              <span className={styles.name}>
                {item.name}
                {item.qty && item.qty > 1 ? (
                  <span className={styles.qty}> × {item.qty}</span>
                ) : null}
              </span>
              <span className={styles.amount}>{fmtCurrency(item.amount)}</span>
              <button
                type="button"
                className={styles.remove}
                onClick={() => void onRemove(item.id)}
                disabled={disabled}
                aria-label={`Remove ${item.name}`}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.addRow}>
        <Input
          label="Other charge"
          placeholder="e.g. Cola"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className={styles.itemInput}
        />
        <Input
          label="₹"
          inputMode="decimal"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className={styles.amountInput}
        />
        <Button onClick={() => void submit()} disabled={busy || disabled}>
          Add
        </Button>
      </div>
    </section>
  );
}
