import { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { byWhen } from '@/lib/events';
import { siteEventSchema, type SiteEvent } from '@/lib/schemas';

export interface UseSiteEventsResult {
  events: SiteEvent[];
  loading: boolean;
  error: string | null;
}

/**
 * Live list of events, soonest first. The website asks for published ones
 * only (all that anonymous visitors may read); admins ask for every event.
 */
export function useSiteEvents(scope: 'published' | 'all'): UseSiteEventsResult {
  const [events, setEvents] = useState<SiteEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const ref =
      scope === 'published'
        ? query(collection(db, 'events'), where('published', '==', true))
        : collection(db, 'events');
    return onSnapshot(
      ref,
      (snap) => {
        const next: SiteEvent[] = [];
        snap.forEach((d) => {
          const parsed = siteEventSchema.safeParse({ ...d.data(), id: d.id });
          if (parsed.success) next.push(parsed.data);
        });
        setEvents(next.sort(byWhen));
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.error('[useSiteEvents] subscription failed:', err);
        setError(err.message);
        setLoading(false);
      },
    );
  }, [scope]);

  return { events, loading, error };
}
