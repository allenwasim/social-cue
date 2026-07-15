import { useMemo, useState } from 'react';
import { Input } from '@/components/ui';
import { fmtCurrency } from '@/lib/billing';
import type { StockItem } from '@/lib/schemas';
import styles from './ExtrasPanel.module.css';

/** Cap on snack search results so the list stays compact. */
const MAX_RESULTS = 6;
/** One-tap chips for the venue's best sellers — no typing for the usual order. */
const QUICK_PICKS = 6;

interface SnackPickerProps {
  stockItems: StockItem[];
  onPick: (item: StockItem) => Promise<void>;
  disabled?: boolean | undefined;
  searchLabel?: string;
}

/**
 * Best-seller chips plus a search box — the fast path to a snack. Shared by
 * the session extras panel, the checkout screen, and pay-later entries.
 */
export function SnackPicker({
  stockItems,
  onPick,
  disabled,
  searchLabel = 'More snacks',
}: SnackPickerProps) {
  const [adding, setAdding] = useState<string | null>(null);
  const [query, setQuery] = useState('');

  async function pick(item: StockItem) {
    setAdding(item.id);
    try {
      await onPick(item);
      setQuery(''); // reset the search so the list collapses after a pick
    } finally {
      setAdding(null);
    }
  }

  const sellable = useMemo(() => stockItems.filter((s) => !s.archived), [stockItems]);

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

  if (sellable.length === 0) return null;

  return (
    <>
      {quickPicks.length > 0 ? (
        <div className={styles.quick} role="group" aria-label="Quick add snacks">
          {quickPicks.map((s) => (
            <button
              key={s.id}
              type="button"
              className={styles.chip}
              onClick={() => void pick(s)}
              disabled={Boolean(disabled) || adding === s.id}
            >
              {s.image ? <img src={s.image} alt="" className={styles.chipThumb} /> : null}
              <span className={styles.chipName}>{s.name}</span>
              <span className={styles.chipPrice}>{fmtCurrency(s.price)}</span>
            </button>
          ))}
        </div>
      ) : null}

      <div className={styles.stockSearch}>
        <Input
          label={searchLabel}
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
                  onClick={() => void pick(s)}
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
    </>
  );
}
