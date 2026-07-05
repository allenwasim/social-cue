import { getStation } from './stations';
import type { FloorStatus } from './schemas';

export interface FloorSummary {
  available: number;
  occupied: number;
  billing: number;
}

/**
 * Station statuses that should appear on the public floor for the doc's table
 * mode: the splittable board contributes either its full card or its A/B
 * halves, never both.
 */
export function visibleStationStatuses(status: FloorStatus): FloorStatus['stations'] {
  return status.stations.filter((s) => {
    const station = getStation(s.id);
    if (!station?.isLarge) return true;
    if (status.tableMode === 'full') return station.largeRole === 'full';
    return station.largeRole === 'A' || station.largeRole === 'B';
  });
}

/** Counts per status across the stations visible in the current table mode. */
export function summarizeStations(status: FloorStatus): FloorSummary {
  const summary: FloorSummary = { available: 0, occupied: 0, billing: 0 };
  for (const s of visibleStationStatuses(status)) {
    summary[s.status] += 1;
  }
  return summary;
}
