import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Timestamp } from 'firebase/firestore';
import { ActiveSessionPanel } from './ActiveSessionPanel';
import type { MoveTarget } from './TablePicker';
import { visibleStations } from '@/lib/stations';
import type { Session } from '@/lib/schemas';

const session: Session = {
  stationId: 'board-2',
  stationType: 'board',
  guestId: 'g',
  guestName: 'Asha',
  startTime: Timestamp.fromMillis(Date.now() - 60_000),
  status: 'active',
  rateSnapshot: 80,
  totalSec: 0,
  sessionBill: 0,
  extras: 0,
  extrasItems: [],
  bill: 0,
  minApplied: false,
  pausedSec: 0,
  priorLegs: [],
};

const noop = () => Promise.resolve();

function targets(occupiedIds: string[] = []): MoveTarget[] {
  return visibleStations('split')
    .filter((s) => s.id !== session.stationId)
    .map((station) => ({ station, occupied: occupiedIds.includes(station.id) }));
}

function renderPanel(moveTargets: MoveTarget[], onAddTable = noop, onStop = noop) {
  return render(
    <ActiveSessionPanel
      session={session}
      groupSessions={[session]}
      moveTargets={moveTargets}
      stockItems={[]}
      onAddExtra={noop}
      onAddStock={noop}
      onRemoveExtra={noop}
      onStop={onStop}
      onCloseTable={noop}
      onMove={noop}
      onAddTable={onAddTable}
    />,
  );
}

test('add-table picker offers every station type, from a board session too', async () => {
  const user = userEvent.setup();
  renderPanel(targets());
  await user.click(screen.getByRole('button', { name: 'Add table' }));
  for (const label of ['Pool 1', 'Pool 2', 'Pool 3', 'Private Room', 'Board 1A', 'Board 3']) {
    expect(screen.getByRole('button', { name: label })).toBeEnabled();
  }
});

test('occupied tables stay visible but disabled instead of vanishing', async () => {
  const user = userEvent.setup();
  renderPanel(targets(['pool-1', 'pool-2', 'pool-3']));
  await user.click(screen.getByRole('button', { name: 'Add table' }));
  expect(screen.getByRole('button', { name: /Pool 1 · busy/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Board 3' })).toBeEnabled();
});

test('a failed add shows the error instead of swallowing it', async () => {
  const user = userEvent.setup();
  renderPanel(targets(), () => Promise.reject(new Error('Pool 1 is occupied')));
  await user.click(screen.getByRole('button', { name: 'Add table' }));
  await user.click(screen.getByRole('button', { name: 'Pool 1' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Pool 1 is occupied');
});

test('grouped sessions offer per-table stop alongside stop-all', () => {
  const second: Session = {
    ...session,
    stationId: 'pool-1',
    stationType: 'pool',
    groupId: 'grp',
    groupPrimary: false,
  };
  const primary: Session = { ...session, groupId: 'grp', groupPrimary: true };
  render(
    <ActiveSessionPanel
      session={primary}
      groupSessions={[primary, second]}
      moveTargets={targets()}
      stockItems={[]}
      onAddExtra={noop}
      onAddStock={noop}
      onRemoveExtra={noop}
      onStop={noop}
      onCloseTable={noop}
      onMove={noop}
      onAddTable={noop}
    />,
  );
  expect(screen.getByRole('button', { name: 'Close this table' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Pause all & bill' })).toBeInTheDocument();
  // moving a grouped table would break the party link, so it isn't offered
  expect(screen.queryByRole('button', { name: 'Move table' })).not.toBeInTheDocument();
});

test('a single table only offers the plain stop', () => {
  renderPanel(targets());
  expect(screen.getByRole('button', { name: 'Pause & bill' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Close this table' })).not.toBeInTheDocument();
});

test('a failed stop shows the error and allows retry', async () => {
  const user = userEvent.setup();
  const onStop = vi
    .fn()
    .mockRejectedValue(new Error('Failed to get document because the client is offline.'));
  renderPanel(targets(), noop, onStop);

  await user.click(screen.getByRole('button', { name: 'Pause & bill' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('client is offline');
  expect(screen.getByRole('button', { name: 'Pause & bill' })).toBeEnabled();
  await user.click(screen.getByRole('button', { name: 'Pause & bill' }));
  expect(onStop).toHaveBeenCalledTimes(2);
});

test('stop disables conflicting actions while saving', async () => {
  const user = userEvent.setup();
  let finish!: () => void;
  const onStop = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  renderPanel(targets(), noop, onStop);

  await user.click(screen.getByRole('button', { name: 'Pause & bill' }));

  expect(screen.getByRole('button', { name: 'Pausing…' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Move table' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Add table' })).toBeDisabled();
  finish();
  expect(await screen.findByRole('button', { name: 'Pause & bill' })).toBeEnabled();
});
