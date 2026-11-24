import { round2 } from './billing';
import type { StockItem, StockMovement } from './schemas';

/** At or below this many units on hand a snack counts as running low. */
export const LOW_STOCK = 3;

/** Saved sale costs take precedence over today's catalogue. Unknown costs do not become profit. */
export function stockProfit(sales: StockMovement[], costs: Map<string, number | undefined>) {
  let revenue = 0,
    units = 0,
    profit = 0,
    expense = 0,
    unknownUnits = 0;
  for (const sale of sales) {
    if (sale.type !== 'sale') continue;
    const amount = sale.amount ?? (sale.unitPrice ?? 0) * sale.qty;
    const cost = sale.unitCost ?? costs.get(sale.stockItemId);
    revenue += amount;
    units += sale.qty;
    if (cost == null) unknownUnits += sale.qty;
    else {
      expense += cost * sale.qty;
      profit += amount - cost * sale.qty;
    }
  }
  return {
    revenue: round2(revenue),
    units,
    expense: round2(expense),
    profit: round2(profit),
    unknownUnits,
  };
}

export type InventoryRow = Record<string, string | number>;

/**
 * The inventory as spreadsheet rows, one per snack in the order given, then a
 * totals row. Stock value is at selling price, as on the Stock page. Cost
 * value is left blank for snacks with no purchase value, and the total counts
 * only the known ones.
 */
export function inventoryRows(items: StockItem[]): InventoryRow[] {
  const total = (pick: (item: StockItem) => number) =>
    round2(items.reduce((sum, item) => sum + pick(item), 0));
  return [
    ...items.map((item) => ({
      Snack: item.name,
      'Price (₹)': item.price,
      'Purchase value (₹)': item.cost ?? '',
      'In stock': item.quantity,
      Status: item.quantity === 0 ? 'Out' : item.quantity <= LOW_STOCK ? 'Low' : 'OK',
      'Stock value (₹)': round2(item.price * item.quantity),
      'Cost value (₹)': item.cost != null ? round2(item.cost * item.quantity) : '',
      'Units sold (all time)': item.soldCount,
    })),
    {
      Snack: 'Total',
      'Price (₹)': '',
      'Purchase value (₹)': '',
      'In stock': total((item) => item.quantity),
      Status: '',
      'Stock value (₹)': total((item) => item.price * item.quantity),
      'Cost value (₹)': total((item) => (item.cost ?? 0) * item.quantity),
      'Units sold (all time)': total((item) => item.soldCount),
    },
  ];
}

/**
 * Snacks booked as lost (taken but never billed) in a set of movements,
 * valued at purchase cost. A loss with no saved cost falls back to the snack's
 * current purchase value; one with neither is counted in units but not value.
 */
export function stockLoss(movements: StockMovement[], costs: Map<string, number | undefined>) {
  let units = 0,
    value = 0,
    unknownUnits = 0;
  for (const m of movements) {
    if (m.type !== 'loss') continue;
    units += m.qty;
    const cost = m.unitCost ?? costs.get(m.stockItemId);
    if (cost == null) unknownUnits += m.qty;
    else value += cost * m.qty;
  }
  return { units, value: round2(value), unknownUnits };
}
