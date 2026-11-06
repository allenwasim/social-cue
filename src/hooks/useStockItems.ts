import { useEffect, useState } from 'react';
import { collection, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { stockItemSchema, type StockItem } from '@/lib/schemas';

export interface UseStockItemsResult {
  items: StockItem[];
  loading: boolean;
}

/**
 * Live subscription to the snack catalogue, ordered for the floor. Archived
 * items are kept (callers filter them) so historical movements still resolve a
 * name. Mirrors {@link useGames} / {@link usePricing}.
 */
export function useStockItems(enabled = true): UseStockItemsResult {
  const [items, setItems] = useState<StockItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) return;
    setLoading(true);
    return onSnapshot(
      collection(db, 'stockItems'),
      (snap) => {
        const next: StockItem[] = [];
        snap.forEach((d) => {
          const parsed = stockItemSchema.safeParse({ ...d.data(), id: d.id });
          if (parsed.success) next.push(parsed.data);
        });
        next.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
        setItems(next);
        setLoading(false);
      },
      // Don't hang the screen on a denied/failed read — surface it and stop.
      (err) => {
        console.error('stockItems subscription failed', err);
        setLoading(false);
      },
    );
  }, [enabled]);

  return { items, loading };
}
