import { Timestamp } from 'firebase/firestore';
import { summarizeStations, visibleStationStatuses } from './floorSummary';
import type { FloorStatus, PublicStationStatus, TableMode } from './schemas';

function makeStatus(tableMode: TableMode, stations: [string, PublicStationStatus][]): FloorStatus {
  return {
    updatedAt: Timestamp.fromMillis(0),
    tableMode,
    shopOpen: true,
    stations: stations.map(([id, status]) => ({ id, status })),
  };
}

const FULL_FLOOR: [string, PublicStationStatus][] = [
  ['board-large-full', 'available'],
  ['board-large-A', 'occupied'],
  ['board-large-B', 'occupied'],
  ['board-2', 'occupied'],
  ['pool-1', 'billing'],
  ['ps4-1', 'available'],
];

test('split mode shows the A/B halves and hides the merged board', () => {
  const visible = visibleStationStatuses(makeStatus('split', FULL_FLOOR));
  const ids = visible.map((s) => s.id);
  expect(ids).toContain('board-large-A');
  expect(ids).toContain('board-large-B');
  expect(ids).not.toContain('board-large-full');
});

test('full mode shows the merged board and hides the halves', () => {
  const visible = visibleStationStatuses(makeStatus('full', FULL_FLOOR));
  const ids = visible.map((s) => s.id);
  expect(ids).toContain('board-large-full');
  expect(ids).not.toContain('board-large-A');
  expect(ids).not.toContain('board-large-B');
});

test('summarize counts only stations visible in the current mode', () => {
  expect(summarizeStations(makeStatus('full', FULL_FLOOR))).toEqual({
    available: 2,
    occupied: 1,
    billing: 1,
  });
  expect(summarizeStations(makeStatus('split', FULL_FLOOR))).toEqual({
    available: 1,
    occupied: 3,
    billing: 1,
  });
});
