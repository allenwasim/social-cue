import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { sessionSchema, type Session } from '@/lib/schemas';

/**
 * Subscribes to a single sessions/{stationId} doc. Used by the session modal
 * so the open session always reflects the freshest server state without
 * waiting on the collection-wide listener used by the floor.
 */
export function useSessionDoc(stationId: string | null): {
  session: Session | undefined;
  loading: boolean;
} {
  const [session, setSession] = useState<Session | undefined>(undefined);
  const [loading, setLoading] = useState<boolean>(stationId != null);

  useEffect(() => {
    if (!stationId) {
      setSession(undefined);
      setLoading(false);
      return;
    }
    setLoading(true);
    return onSnapshot(
      doc(db, 'sessions', stationId),
      (snap) => {
        if (!snap.exists()) {
          setSession(undefined);
          setLoading(false);
          return;
        }
        const parsed = sessionSchema.safeParse({ ...snap.data(), stationId });
        setSession(parsed.success ? parsed.data : undefined);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
  }, [stationId]);

  return { session, loading };
}
