import { useMemo, useState } from 'react';
import { Button, Input } from '@/components/ui';
import { fmtCurrency, round2 } from '@/lib/billing';
import type { ExtrasItem, StockItem } from '@/lib/schemas';
import styles from './ExtrasPanel.module.css';

/** Cap on snack search results so the list stays compact. */
const MAX_RESULTS = 6;
/** One-tap chips for the venue's best sellers — no typing for the usual order. */
const QUICK_PICKS = 6;

interface ExtrasPanelProps {
  items: ExtrasItem[];
  stockItems: StockItem[];
  onAdd: (item: { name: string; amount: number }) => Promise<void>;
  onAddStock: (item: StockItem) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  disabled?: boolean;
}

/**
 * One display row of the extras list. Snack rows with the same stock item are
 * grouped ("Cola × 3") — the data model stays one Firestore row per unit, so
 * "−" simply removes the group's most recent row and "＋" reserves one more.
 */
interface GroupedExtra {
  key: string;
  name: string;
  amount: number;
  count: number;
  /** The row "−" removes — the most recently added unit. */
  lastRowId: string;
  /** Present when the row can be re-added with one tap. */
  stockItem: StockItem | undefined;
}

function groupExtras(items: ExtrasItem[], stockById: Map<string, StockItem>): GroupedExtra[] {
  const groups = new Map<string, GroupedExtra>();
  for (const item of items) {
    const key = item.stockItemId ?? `adhoc:${item.id}`;
    const group = groups.get(key);
    if (group) {
      group.amount = round2(group.amount + item.amount);
      group.count += item.qty ?? 1;
      group.lastRowId = item.id;
    } else {
      groups.set(key, {
        key,
        name: item.name,
        amount: item.amount,
        count: item.qty ?? 1,
        lastRowId: item.id,
        stockItem: item.stockItemId ? stockById.get(item.stockItemId) : undefined,
      });
    }
  }
  return [...groups.values()];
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
  const stockById = useMemo(() => new Map(sellable.map((s) => [s.id, s])), [sellable]);
  const grouped = useMemo(() => groupExtras(items, stockById), [items, stockById]);

  // Best sellers first; ties fall back to the admin's shelf order, then name.
  const quickPicks = useMemo(
    () =>
      [...sellable]
        .filter((s) => s.quantity > 0)
        .sort(
          (a, b) => b.soldCount - a.soldCount || a.order - b.order || a.name.localeCompare(b.name),
        )
        .slice(0, QUICK_PICKS),
    [sellable],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return sellable.filter((s) => s.name.toLowerCase().includes(q)).slice(0, MAX_RESULTS);
  }, [sellable, query]);

  return (
    <section className={styles.panel}>
      <h3 className={styles.heading}>Extras</h3>

      {quickPicks.length > 0 ? (
        <div className={styles.quick} role="group" aria-label="Quick add snacks">
          {quickPicks.map((s) => (
            <button
              key={s.id}
              type="button"
              className={styles.chip}
              onClick={() => void addStock(s)}
              disabled={Boolean(disabled) || adding === s.id}
            >
              {s.image ? <img src={s.image} alt="" className={styles.chipThumb} /> : null}
              <span className={styles.chipName}>{s.name}</span>
              <span className={styles.chipPrice}>{fmtCurrency(s.price)}</span>
            </button>
          ))}
        </div>
      ) : null}

      {sellable.length > 0 ? (
        <div className={styles.stockSearch}>
          <Input
            label="More snacks"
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

      {grouped.length === 0 ? (
        <p className={styles.empty}>No extras yet.</p>
      ) : (
        <ul className={styles.list}>
          {grouped.map((group) => {
            const stock = group.stockItem;
            return (
              <li key={group.key} className={styles.row}>
                <span className={styles.name}>
                  {group.name}
                  {group.count > 1 ? <span className={styles.qty}> × {group.count}</span> : null}
                </span>
                <span className={styles.amount}>{fmtCurrency(group.amount)}</span>
                <span className={styles.stepper}>
                  <button
                    type="button"
                    className={styles.step}
                    onClick={() => void onRemove(group.lastRowId)}
                    disabled={disabled}
                    aria-label={`Remove one ${group.name}`}
                  >
                    −
                  </button>
                  {stock ? (
                    <button
                      type="button"
                      className={styles.step}
                      onClick={() => void addStock(stock)}
                      disabled={Boolean(disabled) || stock.quantity === 0 || adding === stock.id}
                      aria-label={`Add one more ${group.name}`}
                    >
                      ＋
                    </button>
                  ) : null}
                </span>
              </li>
            );
          })}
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
