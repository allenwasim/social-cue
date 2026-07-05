import { render, screen } from '@testing-library/react';
import { Timestamp } from 'firebase/firestore';
import { StatusFloorGrid } from './StatusFloorGrid';
import type { FloorStatus, TableMode } from '@/lib/schemas';

function makeStatus(tableMode: TableMode): FloorStatus {
  const ids = [
    'board-large-full',
    'board-large-A',
    'board-large-B',
    'board-2',
    'board-3',
    'board-4',
    'pool-1',
    'pool-2',
    'pool-3',
    'ps4-1',
  ];
  return {
    updatedAt: Timestamp.fromMillis(0),
    tableMode,
    shopOpen: true,
    stations: ids.map((id) => ({ id, status: 'available' as const })),
  };
}

test('split mode renders the two board halves', () => {
  render(<StatusFloorGrid status={makeStatus('split')} now={new Date()} />);
  expect(screen.getByText('Board 1A')).toBeInTheDocument();
  expect(screen.getByText('Board 1B')).toBeInTheDocument();
  expect(screen.queryByText('Board 1 (full)')).not.toBeInTheDocument();
});

test('full mode renders the merged board', () => {
  render(<StatusFloorGrid status={makeStatus('full')} now={new Date()} />);
  expect(screen.getByText('Board 1 (full)')).toBeInTheDocument();
  expect(screen.queryByText('Board 1A')).not.toBeInTheDocument();
});

test('always renders every fixed station and the service point', () => {
  render(<StatusFloorGrid status={makeStatus('full')} now={new Date()} />);
  for (const label of ['Board 2', 'Board 3', 'Board 4', 'Pool 1', 'Pool 2', 'Pool 3']) {
    expect(screen.getByText(label)).toBeInTheDocument();
  }
  expect(screen.getByText('Private Room')).toBeInTheDocument();
  expect(screen.getByLabelText('Service point')).toBeInTheDocument();
});
