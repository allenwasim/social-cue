import { render, screen } from '@testing-library/react';
import { Timestamp } from 'firebase/firestore';
import { PartialStopPanel } from './PartialStopPanel';
import type { Session } from '@/lib/schemas';

function makeSession(overrides: Partial<Session> & Pick<Session, 'stationId'>): Session {
  return {
    stationType: 'board',
    guestId: 'g',
    guestName: 'Asha',
    startTime: Timestamp.fromMillis(0),
    status: 'stopped',
    rateSnapshot: 80,
    totalSec: 3600,
    sessionBill: 80,
    extras: 0,
    extrasItems: [],
    bill: 80,
    minApplied: false,
    pausedSec: 0,
    priorLegs: [],
    groupId: 'grp',
    ...overrides,
  };
}

const noop = () => Promise.resolve();

test('shows the banked charge and which tables are still playing', () => {
  const stopped = makeSession({ stationId: 'board-2' });
  const playing = makeSession({ stationId: 'pool-1', stationType: 'pool', status: 'active' });
  render(
    <PartialStopPanel
      session={stopped}
      groupSessions={[stopped, playing]}
      onResume={noop}
      onClose={noop}
    />,
  );
  expect(screen.getByText(/Board 2 finished · 1:00:00/)).toBeInTheDocument();
  expect(screen.getByText('₹80')).toBeInTheDocument();
  expect(screen.getByText(/Pool 1 is still playing/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Continue this table' })).toBeInTheDocument();
});
