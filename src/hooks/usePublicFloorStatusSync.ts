import { useEffect, useRef } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type DocumentData,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { ALL_STATIONS } from '@/lib/stations';
import type { PublicStationStatus, TableMode } from '@/lib/schemas';

const STATION_IDS = ALL_STATIONS.map((s) => s.id);
const DEBOUNCE_MS = 400;

/**
 * Keeps the anonymously-readable `public/floorStatus` doc in sync from the
 * staff client. Listens to:
 *   - the `sessions` collection (to know which stations are occupied/billing)
 *   - `settings/tableModes` (for the large board's split/full state)
 *
 * The published doc contains only `{ stationId, status }` per station + the
 * table mode + a timestamp — no names, phones, bills, or guest ids. Sharing
 * the /status URL is therefore safe even though no Cloud Function is used.
 *
 * As long as at least one staff browser is open, the doc stays current. When
 * nobody is signed in, it goes stale — but the lounge is presumably closed.
 */
export function usePublicFloorStatusSync(enabled: boolean): void {
  const sessionsRef = useRef<DocumentData[]>([]);
  const tableModeRef = useRef<TableMode>('split');
  const shopOpenRef = useRef<boolean>(true);
  const flushTimer = useRef<number | null>(null);
  const lastWrittenJson = useRef<string>('');

  useEffect(() => {
    if (!enabled) return;

    const schedule = (): void => {
      if (flushTimer.current != null) window.clearTimeout(flushTimer.current);
      flushTimer.current = window.setTimeout(() => {
        flushTimer.current = null;
        void publish(
          sessionsRef.current,
          tableModeRef.current,
          shopOpenRef.current,
          lastWrittenJson,
        );
      }, DEBOUNCE_MS);
    };

    const unsubSessions = onSnapshot(collection(db, 'sessions'), (snap) => {
      sessionsRef.current = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      schedule();
    });

    const unsubMode = onSnapshot(doc(db, 'settings/tableModes'), (snap) => {
      const data = snap.data();
      const next = data?.large === 'full' ? 'full' : 'split';
      tableModeRef.current = next;
      schedule();
    });

    const unsubShop = onSnapshot(doc(db, 'settings/shopStatus'), (snap) => {
      shopOpenRef.current = snap.data()?.open !== false;
      schedule();
    });

    return () => {
      unsubSessions();
      unsubMode();
      unsubShop();
      if (flushTimer.current != null) {
        window.clearTimeout(flushTimer.current);
        flushTimer.current = null;
      }
    };
  }, [enabled]);
}

async function publish(
  sessions: DocumentData[],
  tableMode: TableMode,
  shopOpen: boolean,
  lastWrittenJson: { current: string },
): Promise<void> {
  const statusById = new Map<string, PublicStationStatus>();
  const sinceById = new Map<string, number>();
  for (const s of sessions) {
    const id = s.id as string;
    const status = s.status as string | undefined;
    if (status === 'active') {
      statusById.set(id, 'occupied');
      const start = s.startTime as { toMillis?: () => number } | undefined;
      if (start?.toMillis) sinceById.set(id, start.toMillis());
    } else if (status === 'stopped') {
      statusById.set(id, 'billing');
    }
  }

  const stations = STATION_IDS.map((id) => {
    const status: PublicStationStatus = statusById.get(id) ?? 'available';
    const since = sinceById.get(id);
    return since != null ? { id, status, sinceMs: since } : { id, status };
  });

  // Skip the write if nothing has actually changed (avoids burning quota
  // on idle re-renders from the underlying listeners).
  const fingerprint = JSON.stringify({ tableMode, shopOpen, stations });
  if (fingerprint === lastWrittenJson.current) return;
  lastWrittenJson.current = fingerprint;

  try {
    await setDoc(doc(db, 'public/floorStatus'), {
      updatedAt: serverTimestamp(),
      tableMode,
      shopOpen,
      stations,
    });
  } catch (err) {
    console.warn('[usePublicFloorStatusSync] failed to publish', err);
  }
}
