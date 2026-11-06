import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Timestamp } from 'firebase/firestore';
import { sessionLogSchema, type Session } from '@/lib/schemas';
import { SettleSheet } from './SettleSheet';

const { settle, continueOn } = vi.hoisted(() => ({
  settle: vi.fn(),
  continueOn: vi.fn(),
}));
vi.mock('@/lib/firebase', () => ({ db: {} }));
vi.mock('@/lib/sessionActions', () => ({
  settleSessionLog: settle,
  continuePendingSession: continueOn,
}));
vi.mock('@/hooks/useSessions', () => ({
  useSessions: () => ({
    sessions: new Map([['pool-2', {} as Session]]),
    error: null,
  }),
}));
vi.mock('@/hooks/useTableMode', () => ({ useTableMode: () => ({ mode: 'split' }) }));
vi.mock('@/hooks/usePricing', () => ({
  usePricing: () => ({ ps4: 150, board: 80, pool: 100 }),
}));

const log = sessionLogSchema.parse({
  id: 'log-1',
  stationId: 'pool-1',
  stationType: 'pool',
  guestId: 'guest-1',
  guestName: 'Asha',
  startTime: Timestamp.fromMillis(0),
  endTime: Timestamp.fromMillis(3600_000),
  durationSec: 3600,
  rateSnapshot: 100,
  sessionBill: 100,
  extras: 0,
  extrasItems: [],
  bill: 100,
  minApplied: false,
  pending: true,
  businessDate: '2026-10-28',
  businessMonth: '2026-10',
});

beforeEach(() => {
  vi.clearAllMocks();
  settle.mockResolvedValue(undefined);
  continueOn.mockResolvedValue(undefined);
});

function renderSheet() {
  const onClose = vi.fn();
  const onContinued = vi.fn();
  render(<SettleSheet log={log} onClose={onClose} onContinued={onContinued} />);
  return { user: userEvent.setup(), onClose, onContinued };
}

test('settles for an edited amount', async () => {
  const { user, onClose } = renderSheet();
  const amount = screen.getByLabelText('Amount paid (₹)');
  expect(amount).toHaveValue('100');

  await user.clear(amount);
  await user.type(amount, '80');
  expect(screen.getByText('Replaces the ₹100 bill')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Cash' }));
  await user.click(screen.getByRole('button', { name: 'Settle · ₹80' }));

  expect(settle).toHaveBeenCalledWith(log, { payment: 'cash', amount: 80 });
  expect(onClose).toHaveBeenCalled();
});

test('will not settle without a valid amount', async () => {
  const { user } = renderSheet();
  await user.clear(screen.getByLabelText('Amount paid (₹)'));
  await user.click(screen.getByRole('button', { name: 'Online' }));

  expect(screen.getByText('Enter an amount of ₹0 or more')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /^Settle · / })).toBeDisabled();
});

test('continues the guest on a free table instead of settling', async () => {
  const { user, onContinued } = renderSheet();
  await user.click(screen.getByRole('button', { name: 'Continue on a table' }));

  expect(screen.getByRole('button', { name: /Pool 2/ })).toBeDisabled();
  await user.click(screen.getByRole('button', { name: 'Board 2' }));

  expect(continueOn).toHaveBeenCalledWith({
    log,
    toStationId: 'board-2',
    pricing: { ps4: 150, board: 80, pool: 100 },
  });
  expect(onContinued).toHaveBeenCalledWith('board-2');
  expect(settle).not.toHaveBeenCalled();
});

test('shows why a continue failed and keeps the bill open', async () => {
  continueOn.mockRejectedValue(new Error('Board 2 is occupied'));
  const { user, onContinued } = renderSheet();
  await user.click(screen.getByRole('button', { name: 'Continue on a table' }));
  await user.click(screen.getByRole('button', { name: 'Board 2' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Board 2 is occupied');
  expect(onContinued).not.toHaveBeenCalled();
});
