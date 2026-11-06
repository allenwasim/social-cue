import { render, screen } from '@testing-library/react';
import { Timestamp } from 'firebase/firestore';
import { sessionSchema } from '@/lib/schemas';
import { requireStation } from '@/lib/stations';
import { StationCard } from './StationCard';
import { SplittableBoardCard } from './SplittableBoardCard';
const session = sessionSchema.parse({
  stationId: 'pool-1',
  stationType: 'pool',
  guestId: 'g',
  guestName: 'Guest',
  startTime: Timestamp.fromMillis(0),
  status: 'stopped',
  rateSnapshot: 100,
  totalSec: 3600,
  bill: 100,
});
const pricing = { pool: 100, board: 100, ps4: 100 };
test('a stopped floor session is visibly and accessibly paused', () => {
  render(<StationCard station={requireStation('pool-1')} session={session} pricing={pricing} />);
  expect(screen.getByText('Paused')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Pool 1, paused' })).toBeInTheDocument();
  expect(screen.getByText('1:00:00')).toBeInTheDocument();
  expect(screen.getByText('₹100')).toBeInTheDocument();
});
test('full board uses the same paused status', () => {
  render(
    <SplittableBoardCard
      mode="full"
      sessions={
        new Map([
          ['board-large-full', { ...session, stationId: 'board-large-full', stationType: 'board' }],
        ])
      }
      pricing={pricing}
      onOpenStation={() => undefined}
    />,
  );
  expect(screen.getByRole('button', { name: 'Board 1 (full), paused' })).toBeInTheDocument();
  expect(screen.getByText('Paused')).toBeInTheDocument();
});
