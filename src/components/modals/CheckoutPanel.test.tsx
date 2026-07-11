import { render, screen } from '@testing-library/react';
import { Timestamp } from 'firebase/firestore';
import { CheckoutPanel } from './CheckoutPanel';
import type { Session } from '@/lib/schemas';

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
  expect(screen.getByRole('button', { name: 'Continue all tables' })).toBeInTheDocument();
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
  const userEvent = (await import('@testing-library/user-event')).default;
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
