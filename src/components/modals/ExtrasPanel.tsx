import { useMemo, useState } from 'react';
import { Button, Input } from '@/components/ui';
import { fmtCurrency } from '@/lib/billing';
import type { ExtrasItem, StockItem } from '@/lib/schemas';
import styles from './ExtrasPanel.module.css';

/** Cap on snack search results so the list stays compact. */
const MAX_RESULTS = 6;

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
  const [query, setQuery] = useState('');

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
      setQuery(''); // reset the search so the list collapses after a pick
    } finally {
      setAdding(null);
    }
  }

  const sellable = useMemo(() => stockItems.filter((s) => !s.archived), [stockItems]);
  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return sellable.filter((s) => s.name.toLowerCase().includes(q)).slice(0, MAX_RESULTS);
  }, [sellable, query]);

  return (
    <section className={styles.panel}>
      <h3 className={styles.heading}>Extras</h3>

      {sellable.length > 0 ? (
        <div className={styles.stockSearch}>
          <Input
            label="Add a snack"
            placeholder="Search snacks…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query.trim() && results.length === 0 ? (
            <p className={styles.empty}>No snacks match “{query.trim()}”.</p>
          ) : null}
          {results.length > 0 ? (
            <ul className={styles.results}>
              {results.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    className={styles.result}
                    onClick={() => void addStock(s)}
                    disabled={Boolean(disabled) || s.quantity === 0 || adding === s.id}
                  >
                    <span className={styles.resultBody}>
                      <span className={styles.resultName}>{s.name}</span>
                      <span className={styles.resultMeta}>
                        {fmtCurrency(s.price)} ·{' '}
                        {s.quantity === 0 ? 'out of stock' : `${s.quantity} left`}
                      </span>
                    </span>
                    {s.image ? (
                      <img src={s.image} alt="" className={styles.resultThumb} />
                    ) : (
                      <span className={styles.resultThumbFallback} aria-hidden="true">
                        🍫
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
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
