import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { businessDate } from '@/lib/businessDay';
import type { ManualSessionInput } from '@/lib/sessionActions';
import { AddPastSessionSheet } from './AddPastSessionSheet';

vi.mock('@/hooks/useGuests', () => ({
  useGuests: () => ({ guests: [], loading: false }),
}));
vi.mock('@/hooks/usePricing', () => ({
  usePricing: () => ({ ps4: 500, board: 80, pool: 100 }),
}));

const addManualSessionLog = vi.hoisted(() =>
  vi.fn<(input: ManualSessionInput) => Promise<string>>().mockResolvedValue('log-1'),
);
vi.mock('@/lib/sessionActions', () => ({ addManualSessionLog }));

/** The input the sheet handed to the log action on its only call. */
function savedInput(): ManualSessionInput {
  const call = addManualSessionLog.mock.calls[0];
  if (!call) throw new Error('the sheet never called addManualSessionLog');
  return call[0];
}

async function fillNight(
  user: ReturnType<typeof userEvent.setup>,
  { night, start, end }: { night: string; start: string; end: string },
) {
  await user.type(screen.getByLabelText('Guest name'), 'Azam Barami');
  await user.clear(screen.getByLabelText('Night of'));
  await user.type(screen.getByLabelText('Night of'), night);
  await user.type(screen.getByLabelText('Start time'), start);
  await user.type(screen.getByLabelText('End time'), end);
  await user.type(screen.getByLabelText('Amount (₹)'), '499');
}

beforeEach(() => addManualSessionLog.mockClear());

test('small-hours times land on the next calendar day but stay on the chosen night', async () => {
  const user = userEvent.setup();
  render(<AddPastSessionSheet onAdded={vi.fn()} onClose={vi.fn()} />);
  // "2:30–3:30 am on the night of the 25th" really happened on the 26th
  await fillNight(user, { night: '2026-07-25', start: '02:30', end: '03:30' });

  expect(screen.getByText(/Played/)).toHaveTextContent('26 Jul, 2:30 AM');

  await user.click(screen.getByRole('button', { name: 'Save session' }));
  const call = savedInput();
  expect(call.startTime.getDate()).toBe(26);
  expect(call.endTime.getDate()).toBe(26);
  // and the rollover files it under the night the guest actually played
  expect(businessDate(call.endTime)).toBe('2026-07-25');
  expect(call).toMatchObject({ guestName: 'Azam Barami', amount: 499, payment: 'cash', rate: 500 });
});

test('an ordinary evening keeps its own calendar day', async () => {
  const user = userEvent.setup();
  render(<AddPastSessionSheet onAdded={vi.fn()} onClose={vi.fn()} />);
  await fillNight(user, { night: '2026-07-25', start: '20:00', end: '22:00' });

  await user.click(screen.getByRole('button', { name: 'Save session' }));
  const call = savedInput();
  expect(call.startTime.getDate()).toBe(25);
  expect(businessDate(call.endTime)).toBe('2026-07-25');
});

test('a session running past midnight is two hours, not negative', async () => {
  const user = userEvent.setup();
  render(<AddPastSessionSheet onAdded={vi.fn()} onClose={vi.fn()} />);
  await fillNight(user, { night: '2026-07-25', start: '23:00', end: '01:00' });

  await user.click(screen.getByRole('button', { name: 'Save session' }));
  const call = savedInput();
  expect(call.endTime.getTime() - call.startTime.getTime()).toBe(2 * 3600_000);
  expect(businessDate(call.endTime)).toBe('2026-07-25');
});
