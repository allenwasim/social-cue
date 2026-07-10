import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Timestamp } from 'firebase/firestore';
import { ExtrasPanel } from './ExtrasPanel';
import type { ExtrasItem, StockItem } from '@/lib/schemas';

function makeStock(overrides: Partial<StockItem> & Pick<StockItem, 'id' | 'name'>): StockItem {
  return {
    price: 40,
    quantity: 10,
    order: 0,
    soldCount: 0,
    archived: false,
    createdAt: Timestamp.fromMillis(0),
    ...overrides,
  };
}

function makeExtra(id: string, name: string, amount: number, stockItemId?: string): ExtrasItem {
  return { id, name, amount, ...(stockItemId ? { stockItemId, qty: 1, unitPrice: amount } : {}) };
}

const noop = () => Promise.resolve();

test('shows best sellers as one-tap quick-add chips', async () => {
  const user = userEvent.setup();
  const cola = makeStock({ id: 'cola', name: 'Cola', soldCount: 50 });
  const chips = makeStock({ id: 'chips', name: 'Chips', soldCount: 90 });
  const onAddStock = vi.fn().mockResolvedValue(undefined);
  render(
    <ExtrasPanel
      items={[]}
      stockItems={[cola, chips]}
      onAdd={noop}
      onAddStock={onAddStock}
      onRemove={noop}
    />,
  );
  const quick = screen.getByRole('group', { name: 'Quick add snacks' });
  const buttons = quick.querySelectorAll('button');
  // best seller first
  expect(buttons[0]).toHaveTextContent('Chips');
  expect(buttons[1]).toHaveTextContent('Cola');

  await user.click(buttons[0]!);
  expect(onAddStock).toHaveBeenCalledWith(chips);
});

test('out-of-stock and archived snacks stay out of the quick chips', () => {
  render(
    <ExtrasPanel
      items={[]}
      stockItems={[
        makeStock({ id: 'gone', name: 'Gone', quantity: 0 }),
        makeStock({ id: 'old', name: 'Old', archived: true }),
        makeStock({ id: 'cola', name: 'Cola' }),
      ]}
      onAdd={noop}
      onAddStock={noop}
      onRemove={noop}
    />,
  );
  const quick = screen.getByRole('group', { name: 'Quick add snacks' });
  expect(quick).toHaveTextContent('Cola');
  expect(quick).not.toHaveTextContent('Gone');
  expect(quick).not.toHaveTextContent('Old');
});

test('groups repeated snacks into one row with a combined amount', () => {
  const cola = makeStock({ id: 'cola', name: 'Cola', price: 40 });
  render(
    <ExtrasPanel
      items={[
        makeExtra('r1', 'Cola', 40, 'cola'),
        makeExtra('r2', 'Cola', 40, 'cola'),
        makeExtra('r3', 'Nachos', 120),
      ]}
      stockItems={[cola]}
      onAdd={noop}
      onAddStock={noop}
      onRemove={noop}
    />,
  );
  expect(screen.getByText('× 2')).toBeInTheDocument();
  expect(screen.getByText('₹80')).toBeInTheDocument();
  // the ad-hoc charge stays its own row
  expect(screen.getByText('Nachos')).toBeInTheDocument();
});

test('＋ re-adds the snack and − removes the most recent unit', async () => {
  const user = userEvent.setup();
  const cola = makeStock({ id: 'cola', name: 'Cola' });
  const onAddStock = vi.fn().mockResolvedValue(undefined);
  const onRemove = vi.fn().mockResolvedValue(undefined);
  render(
    <ExtrasPanel
      items={[makeExtra('r1', 'Cola', 40, 'cola'), makeExtra('r2', 'Cola', 40, 'cola')]}
      stockItems={[cola]}
      onAdd={noop}
      onAddStock={onAddStock}
      onRemove={onRemove}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Add one more Cola' }));
  expect(onAddStock).toHaveBeenCalledWith(cola);

  await user.click(screen.getByRole('button', { name: 'Remove one Cola' }));
  expect(onRemove).toHaveBeenCalledWith('r2');
});

test('＋ is disabled when the snack ran out of stock', () => {
  const cola = makeStock({ id: 'cola', name: 'Cola', quantity: 0 });
  render(
    <ExtrasPanel
      items={[makeExtra('r1', 'Cola', 40, 'cola')]}
      stockItems={[cola]}
      onAdd={noop}
      onAddStock={noop}
      onRemove={noop}
    />,
  );
  expect(screen.getByRole('button', { name: 'Add one more Cola' })).toBeDisabled();
});
