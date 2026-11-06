import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Timestamp } from 'firebase/firestore';
import { CheckoutPanel } from './CheckoutPanel';
import type { Session, StockItem } from '@/lib/schemas';

function makeStopped(overrides: Partial<Session> & Pick<Session, 'stationId'>): Session {
  return {
    stationType: 'board',
    guestId: 'g1',
    guestName: 'Asha',
    startTime: Timestamp.fromMillis(Date.UTC(2026, 6, 10, 14, 0)),
    status: 'stopped',
    rateSnapshot: 200,
    totalSec: 3600,
    sessionBill: 200,
    extras: 0,
    extrasItems: [],
    bill: 200,
    minApplied: false,
    pausedSec: 0,
    stoppedAt: Timestamp.fromMillis(Date.UTC(2026, 6, 10, 15, 0)),
    priorLegs: [],
    ...overrides,
  };
}

const noop = () => Promise.resolve();
const noopSync = vi.fn();

test('a party of two tables shows one combined bill with per-table rows', () => {
  const primary = makeStopped({
    stationId: 'board-2',
    groupId: 'grp',
    groupPrimary: true,
    extrasItems: [{ id: 'e1', name: 'Cola', amount: 40 }],
    extras: 40,
    bill: 240,
  });
  const added = makeStopped({
    stationId: 'pool-1',
    stationType: 'pool',
    groupId: 'grp',
    groupPrimary: false,
    sessionBill: 300,
    bill: 300,
  });
  render(
    <CheckoutPanel
      session={added}
      linkedSessions={[primary]}
      onResume={noop}
      onCheckout={noop}
      onCancel={noopSync}
    />,
  );

  expect(screen.getByText('Tables this visit')).toBeInTheDocument();
  // primary leads even though checkout opened from the added table
  expect(screen.getByText(/Board 2 · 1:00:00/)).toBeInTheDocument();
  expect(screen.getByText(/Pool 1 · 1:00:00/)).toBeInTheDocument();
  // combined default: 200 + 300 time + 40 extras
  expect(screen.getByLabelText('Final amount (₹)')).toHaveValue('540');
  expect(screen.getByRole('button', { name: 'Resume all tables' })).toBeInTheDocument();
  expect(screen.getByRole('status')).toHaveTextContent('All tables paused');
  expect(screen.getByRole('status')).toHaveTextContent('No time charges accrue until you resume.');
});

test('a single table keeps the plain time row and its own bill', () => {
  render(
    <CheckoutPanel
      session={makeStopped({ stationId: 'board-3' })}
      onResume={noop}
      onCheckout={noop}
      onCancel={noopSync}
    />,
  );
  expect(screen.getByText('Time')).toBeInTheDocument();
  expect(screen.queryByText('Tables this visit')).not.toBeInTheDocument();
  expect(screen.getByLabelText('Final amount (₹)')).toHaveValue('200');
});

test('pay later frees the table without picking a payment method', async () => {
  const user = userEvent.setup();
  const onCheckout = vi.fn().mockResolvedValue(undefined);
  render(
    <CheckoutPanel
      session={makeStopped({ stationId: 'board-3' })}
      onResume={noop}
      onCheckout={onCheckout}
      onCancel={noopSync}
    />,
  );
  await user.click(screen.getByRole('button', { name: 'Pay later' }));
  expect(onCheckout).toHaveBeenCalledWith({ payLater: true, finalBill: 200, remark: '' });
  // the paid path still demands a method
  expect(screen.getByRole('button', { name: /Confirm/ })).toBeDisabled();
});

const cola: StockItem = {
  id: 'cola',
  name: 'Cola',
  price: 40,
  quantity: 5,
  order: 0,
  soldCount: 9,
  archived: false,
  createdAt: Timestamp.fromMillis(0),
};

test('a snack can still be added at checkout and the bill follows', async () => {
  const user = userEvent.setup();
  const onAddStock = vi.fn().mockResolvedValue(undefined);
  const base = makeStopped({ stationId: 'board-3' });
  const { rerender } = render(
    <CheckoutPanel
      session={base}
      stockItems={[cola]}
      onAddStock={onAddStock}
      onResume={noop}
      onCheckout={noop}
      onCancel={noopSync}
    />,
  );

  await user.click(screen.getByText('Add a snack to this bill'));
  await user.click(screen.getByRole('button', { name: /Cola/ }));
  expect(onAddStock).toHaveBeenCalledWith(cola);

  // the session doc updates via the live subscription — the bill input
  // follows the new total because staff hasn't typed their own figure
  const withSnack = makeStopped({
    stationId: 'board-3',
    extrasItems: [{ id: 'e1', name: 'Cola', amount: 40, stockItemId: 'cola', qty: 1 }],
    extras: 40,
    bill: 240,
  });
  rerender(
    <CheckoutPanel
      session={withSnack}
      stockItems={[cola]}
      onAddStock={onAddStock}
      onResume={noop}
      onCheckout={noop}
      onCancel={noopSync}
    />,
  );
  expect(screen.getByLabelText('Final amount (₹)')).toHaveValue('240');
});

test('a manually typed amount is never overwritten by later updates', async () => {
  const user = userEvent.setup();
  const base = makeStopped({ stationId: 'board-3' });
  const { rerender } = render(
    <CheckoutPanel session={base} onResume={noop} onCheckout={noop} onCancel={noopSync} />,
  );
  const input = screen.getByLabelText('Final amount (₹)');
  await user.clear(input);
  await user.type(input, '180');
  rerender(
    <CheckoutPanel
      session={makeStopped({ stationId: 'board-3', extras: 40, bill: 240 })}
      onResume={noop}
      onCheckout={noop}
      onCancel={noopSync}
    />,
  );
  expect(input).toHaveValue('180');
});
