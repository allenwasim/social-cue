import { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  startAfter,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { rangeDateStrings, type DateRange } from '@/lib/dateRange';

export const DEFAULT_PAGE_SIZE = 50;
/** Safety net so "Load all" on a huge range can't run away with reads. */
const MAX_AUTO_PAGES = 20;

export interface UsePagedRowsOptions<T> {
  collectionPath: string;
  /** `yyyy-MM-dd` field the range filters and orders on. */
  dateField?: string;
  parse: (id: string, data: DocumentData) => T | undefined;
  range: DateRange;
  pageSize?: number;
  /** Skip all reads (e.g. a tab whose data isn't on screen). */
  enabled?: boolean;
  /** Pull the whole range up front — for views that aggregate it, like Analytics. */
  fetchAll?: boolean;
  /** Larger continuation batches reduce round trips without delaying the first page. */
  fetchAllPageSize?: number;
  /**
   * Narrows the range to documents where `field == value`. Needed when rules
   * only allow a slice of the collection (staff may read expenses, not the
   * whole ledger): the query itself must prove it stays inside that slice.
   * Pair it with a composite index on (field, dateField desc).
   */
  where?: { field: string; value: string };
}

export interface UsePagedRowsResult<T> {
  rows: T[];
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  /** Exact number of documents in range (one aggregation read), null while counting. */
  total: number | null;
  /** Documents the schema rejected — surfaced so bad data isn't invisible. */
  skipped: number;
  error: string | null;
  loadMore: () => void;
  loadAll: () => void;
  /** Re-fetch the first page — call after a mutation to pick up the change. */
  refresh: () => void;
}

/**
 * Pages through a date-ranged collection with one-time reads instead of a live
 * subscription.
 *
 * History pages used to subscribe to whole months at a time, so every write
 * re-delivered documents to every open device — the pattern that exhausted the
 * daily read quota. Here the list is fetched a page at a time, the range total
 * comes from a single aggregation read, and callers refresh explicitly after
 * their own mutations.
 *
 * Ordering is by `dateField` alone (a range filter and its order key on one
 * field need no composite index); callers sort within a day client-side.
 */
export function usePagedRows<T>({
  collectionPath,
  dateField = 'businessDate',
  parse,
  range,
  pageSize = DEFAULT_PAGE_SIZE,
  enabled = true,
  fetchAll = false,
  fetchAllPageSize = pageSize,
  where: equals,
}: UsePagedRowsOptions<T>): UsePagedRowsResult<T> {
  const { from, to } = rangeDateStrings(range);
  const equalsField = equals?.field;
  const equalsValue = equals?.value;

  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [total, setTotal] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [skipped, setSkipped] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  const parseRef = useRef(parse);
  parseRef.current = parse;
  const cursorRef = useRef<QueryDocumentSnapshot | null>(null);
  // Bumped on every range/refresh change so in-flight pages from an older
  // query can't append their rows to the new list.
  const generationRef = useRef(0);

  /**
   * One page. `size` is how many documents the server returned; `rows` only
   * those that parsed. Paging must key off `size` — judging "is there another
   * page?" by the parsed count stops early the moment one document fails
   * validation, which is how a 30-day range came back holding a week.
   */
  // The range as one query; pages and the count both read exactly this, so a
  // filtered view needs only the one index.
  const rangeQuery = useCallback(
    () =>
      query(
        collection(db, collectionPath),
        ...(equalsField != null ? [where(equalsField, '==', equalsValue)] : []),
        where(dateField, '>=', from),
        where(dateField, '<=', to),
        orderBy(dateField, 'desc'),
      ),
    [collectionPath, dateField, from, to, equalsField, equalsValue],
  );

  const fetchPage = useCallback(
    async (
      after: QueryDocumentSnapshot | null,
      generation: number,
      size = pageSize,
    ): Promise<{ rows: T[]; size: number }> => {
      const constraints = [...(after ? [startAfter(after)] : []), limit(size)];
      const snap = await getDocs(query(rangeQuery(), ...constraints));
      if (generation !== generationRef.current) return { rows: [], size: 0 };

      const next: T[] = [];
      let dropped = 0;
      snap.forEach((d) => {
        const parsed = parseRef.current(d.id, d.data());
        if (parsed) next.push(parsed);
        else dropped += 1;
      });
      if (dropped > 0) {
        // Never lose a row in silence — a malformed document is data the
        // operator needs to know about, not something to hide.
        console.warn(
          `[${collectionPath}] ${dropped} document(s) failed validation and were skipped`,
        );
        setSkipped((prev) => prev + dropped);
      }
      cursorRef.current = snap.docs[snap.docs.length - 1] ?? cursorRef.current;
      setHasMore(snap.size === size);
      return { rows: next, size: snap.size };
    },
    [collectionPath, rangeQuery, pageSize],
  );

  // First page + exact range count whenever the range (or refresh key) changes.
  useEffect(() => {
    const generation = generationRef.current + 1;
    generationRef.current = generation;
    cursorRef.current = null;
    setLoadingMore(false);
    setRows([]);
    setHasMore(false);
    if (!enabled) {
      setRows([]);
      setLoading(false);
      setHasMore(false);
      setTotal(null);
      return;
    }
    setLoading(true);
    setError(null);
    setTotal(null);
    setSkipped(0);

    // Count independently; it must not wait for every page of a large month.
    void getCountFromServer(rangeQuery())
      .then((snapshot) => {
        if (generation === generationRef.current) setTotal(snapshot.data().count);
      })
      .catch(() => {
        /* Counts are optional; rows can still load. */
      });

    void (async () => {
      try {
        const first = await fetchPage(null, generation);
        if (generation !== generationRef.current) return;
        setRows(first.rows);
        // Render page one immediately; finish range totals in larger batches.
        if (fetchAll && first.size === pageSize) {
          setLoadingMore(true);
          const maxDocuments = MAX_AUTO_PAGES * pageSize;
          let loaded = first.size;
          while (loaded < maxDocuments) {
            const batchSize = Math.min(Math.max(pageSize, fetchAllPageSize), maxDocuments - loaded);
            const batch = await fetchPage(cursorRef.current, generation, batchSize);
            if (generation !== generationRef.current) return;
            loaded += batch.size;
            setRows((prev) => [...prev, ...batch.rows]);
            if (batch.size < batchSize) break;
          }
        }
      } catch (err) {
        if (generation !== generationRef.current) return;
        setError(err instanceof Error ? err.message : 'Could not load entries.');
      } finally {
        if (generation === generationRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    })();
    return () => {
      generationRef.current += 1;
    };
  }, [rangeQuery, reloadKey, fetchPage, enabled, fetchAll, pageSize, fetchAllPageSize]);

  const loadMore = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    const generation = generationRef.current;
    setLoadingMore(true);
    void (async () => {
      try {
        const more = await fetchPage(cursorRef.current, generation);
        if (generation !== generationRef.current) return;
        setRows((prev) => [...prev, ...more.rows]);
      } catch (err) {
        if (generation === generationRef.current) {
          setError(err instanceof Error ? err.message : 'Could not load more entries.');
        }
      } finally {
        if (generation === generationRef.current) setLoadingMore(false);
      }
    })();
  }, [fetchPage, hasMore, loading, loadingMore]);

  const loadAll = useCallback(() => {
    if (loading || loadingMore || !hasMore) return;
    const generation = generationRef.current;
    setLoadingMore(true);
    void (async () => {
      try {
        for (let page = 0; page < MAX_AUTO_PAGES; page += 1) {
          const more = await fetchPage(cursorRef.current, generation);
          if (generation !== generationRef.current) return;
          setRows((prev) => [...prev, ...more.rows]);
          if (more.size < pageSize) break;
        }
      } catch (err) {
        if (generation === generationRef.current) {
          setError(err instanceof Error ? err.message : 'Could not load more entries.');
        }
      } finally {
        if (generation === generationRef.current) setLoadingMore(false);
      }
    })();
  }, [fetchPage, hasMore, loading, loadingMore, pageSize]);

  const refresh = useCallback(() => setReloadKey((k) => k + 1), []);

  return {
    rows,
    loading,
    loadingMore,
    hasMore,
    total,
    skipped,
    error,
    loadMore,
    loadAll,
    refresh,
  };
}
