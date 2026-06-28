import { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  onSnapshot,
  query,
  where,
  orderBy,
  type QueryConstraint,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { businessMonthsInRange, rangeDateStrings, type DateRange } from '@/lib/dateRange';

export interface UseDateRangeRowsResult<T> {
  rows: T[];
  loading: boolean;
}

export interface UseDateRangeRowsOptions<T> {
  collectionPath: string;
  monthField?: string;
  dateField?: string;
  orderByField: string;
  orderByDir?: 'asc' | 'desc';
  extraConstraints?: QueryConstraint[];
  parse: (id: string, data: Record<string, unknown>) => T | undefined;
  range: DateRange;
}

/**
 * Subscribes to all Firestore docs in `collectionPath` whose `businessMonth`
 * falls inside the given range, then filters rows to the exact day window.
 *
 * Used by Session Log / Accounts / Analytics so the operator can switch
 * between 7-day, 30-day, and custom windows from a single control.
 */
export function useDateRangeRows<T extends { businessDate: string }>({
  collectionPath,
  monthField = 'businessMonth',
  dateField = 'businessDate',
  orderByField,
  orderByDir = 'desc',
  extraConstraints,
  parse,
  range,
}: UseDateRangeRowsOptions<T>): UseDateRangeRowsResult<T> {
  const months = useMemo(() => businessMonthsInRange(range.from, range.to), [range.from, range.to]);
  const { from, to } = useMemo(() => rangeDateStrings(range), [range]);
  const parseRef = useRef(parse);
  parseRef.current = parse;

  const [byMonth, setByMonth] = useState<Map<string, T[]>>(() => new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubs: (() => void)[] = [];
    let pending = months.length;
    if (pending === 0) {
      setByMonth(new Map());
      setLoading(false);
      return;
    }
    setLoading(true);

    for (const month of months) {
      const col = collection(db, collectionPath);
      const q = query(
        col,
        where(monthField, '==', month),
        orderBy(orderByField, orderByDir),
        ...(extraConstraints ?? []),
      );
      const unsub = onSnapshot(q, (snap) => {
        const next: T[] = [];
        snap.forEach((d: QueryDocumentSnapshot) => {
          const parsed = parseRef.current(d.id, d.data());
          if (parsed) next.push(parsed);
        });
        setByMonth((prev) => {
          const out = new Map(prev);
          out.set(month, next);
          return out;
        });
        pending = Math.max(0, pending - 1);
        if (pending === 0) setLoading(false);
      });
      unsubs.push(unsub);
    }

    return () => {
      unsubs.forEach((u) => {
        u();
      });
    };
  }, [collectionPath, monthField, orderByField, orderByDir, months, extraConstraints]);

  const rows = useMemo(() => {
    const merged: T[] = [];
    for (const month of months) {
      const list = byMonth.get(month) ?? [];
      for (const r of list) {
        const value = (r as Record<string, unknown>)[dateField];
        if (typeof value === 'string' && value >= from && value <= to) {
          merged.push(r);
        }
      }
    }
    return merged;
  }, [byMonth, months, from, to, dateField]);

  return { rows, loading };
}
