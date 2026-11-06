import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { sessionLogSchema, type SessionLog } from '@/lib/schemas';

/** Subscribe only to outstanding bills, across every date; settlements disappear immediately. */
export function useUnpaidSessions(enabled: boolean) {
  const [state, setState] = useState<{
    rows: SessionLog[];
    loading: boolean;
    error: string | null;
    skipped: number;
  }>({ rows: [], loading: true, error: null, skipped: 0 });
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    if (!enabled) return;
    setState({ rows: [], loading: true, error: null, skipped: 0 });
    let current = true;
    const unsubscribe = onSnapshot(
      query(collection(db, 'sessionLog'), where('pending', '==', true)),
      (snapshot) => {
        if (!current) return;
        const rows: SessionLog[] = [];
        let skipped = 0;
        snapshot.forEach((doc) => {
          const parsed = sessionLogSchema.safeParse({ ...doc.data(), id: doc.id });
          if (parsed.success) rows.push(parsed.data);
          else skipped += 1;
        });
        rows.sort(
          (a, b) =>
            a.businessDate.localeCompare(b.businessDate) ||
            a.startTime.toMillis() - b.startTime.toMillis(),
        );
        setState({ rows, loading: false, error: null, skipped });
      },
      (error) => {
        if (current) setState({ rows: [], loading: false, error: error.message, skipped: 0 });
      },
    );
    return () => {
      current = false;
      unsubscribe();
    };
  }, [enabled, retryKey]);

  return { ...state, retry: () => setRetryKey((key) => key + 1) };
}
