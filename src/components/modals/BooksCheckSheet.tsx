import { useCallback, useEffect, useState } from 'react';
import { collection, getDocs, orderBy, query, where, type DocumentData } from 'firebase/firestore';
import { BottomSheet, Button, StampPill } from '@/components/ui';
import { db } from '@/lib/firebase';
import { fmtCurrency } from '@/lib/billing';
import { rangeDateStrings, type DateRange } from '@/lib/dateRange';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import { reconcileBooks, type BooksReport } from '@/lib/reconcile';
import { backfillLedgerRow } from '@/lib/sessionActions';
import { backfillSnackSale } from '@/lib/stockActions';
import {
  accountSchema,
  sessionLogSchema,
  stockMovementSchema,
  type Account,
  type SessionLog,
  type StockMovement,
} from '@/lib/schemas';
import styles from './BooksCheckSheet.module.css';

interface BooksCheckSheetProps {
  range: DateRange;
  /** Called after a repair so the page behind can pick up the new rows. */
  onRepaired: () => void;
  onClose: () => void;
}

async function fetchRange<T>(
  collectionPath: string,
  from: string,
  to: string,
  parse: (id: string, data: DocumentData) => T | undefined,
): Promise<T[]> {
  const snap = await getDocs(
    query(
      collection(db, collectionPath),
      where('businessDate', '>=', from),
      where('businessDate', '<=', to),
      orderBy('businessDate', 'desc'),
    ),
  );
  const rows: T[] = [];
  snap.forEach((d) => {
    const parsed = parse(d.id, d.data());
    if (parsed) rows.push(parsed);
  });
  return rows;
}

/**
 * Cross-checks bills, the ledger, and the stock ledger for the current range,
 * and repairs what it safely can. Deliberately on demand — it reads the whole
 * range, so it runs when an admin asks rather than on every page view.
 */
export function BooksCheckSheet({ range, onRepaired, onClose }: BooksCheckSheetProps) {
  const [report, setReport] = useState<BooksReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [fixing, setFixing] = useState<'ledger' | 'snacks' | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = useCallback(async () => {
    setBusy(true);
    setError(null);
    setNote(null);
    try {
      const { from, to } = rangeDateStrings(range);
      const [logs, accounts, movements] = await Promise.all([
        fetchRange<SessionLog>('sessionLog', from, to, (id, data) => {
          const parsed = sessionLogSchema.safeParse({ ...data, id });
          return parsed.success ? parsed.data : undefined;
        }),
        fetchRange<Account>('accounts', from, to, (id, data) => {
          const parsed = accountSchema.safeParse({ ...data, id });
          return parsed.success ? parsed.data : undefined;
        }),
        fetchRange<StockMovement>('stockMovements', from, to, (id, data) => {
          const parsed = stockMovementSchema.safeParse({ ...data, id });
          return parsed.success ? parsed.data : undefined;
        }),
      ]);
      setReport(reconcileBooks({ logs, accounts, movements }));
    } catch (err) {
      setError(
        err instanceof Error ? describeFirestoreError(err.message) : 'Could not read the books.',
      );
    } finally {
      setBusy(false);
    }
  }, [range]);

  useEffect(() => {
    void run();
  }, [run]);

  async function fixLedger() {
    if (!report) return;
    setFixing('ledger');
    setError(null);
    try {
      let written = 0;
      for (const log of report.missingLedger) {
        if (await backfillLedgerRow(log)) written += 1;
      }
      setNote(`Booked ${written} missing income ${written === 1 ? 'entry' : 'entries'}.`);
      onRepaired();
      await run();
    } catch (err) {
      setError(
        err instanceof Error ? describeFirestoreError(err.message) : 'Could not repair the ledger.',
      );
    } finally {
      setFixing(null);
    }
  }

  async function fixSnacks() {
    if (!report) return;
    setFixing('snacks');
    setError(null);
    try {
      for (const miss of report.missingSnackSales) {
        await backfillSnackSale({
          stockItemId: miss.stockItemId,
          name: miss.name,
          qty: miss.qty,
          unitPrice: miss.unitPrice,
          amount: miss.amount,
          sessionLogId: miss.log.id,
          businessDate: miss.log.businessDate,
          businessMonth: miss.log.businessMonth,
        });
      }
      setNote(`Recorded ${report.missingSnackSales.length} missing snack sale(s).`);
      onRepaired();
      await run();
    } catch (err) {
      setError(
        err instanceof Error
          ? describeFirestoreError(err.message)
          : 'Could not repair the stock ledger.',
      );
    } finally {
      setFixing(null);
    }
  }

  const clean =
    report?.missingLedger.length === 0 &&
    report.orphanLedger.length === 0 &&
    report.missingSnackSales.length === 0;

  return (
    <BottomSheet open onClose={onClose} title="Books check">
      <div className={styles.body}>
        {busy && !report ? <p className={styles.muted}>Reading the books…</p> : null}

        {report ? (
          <>
            <p className={styles.muted}>
              Checked {report.checkedLogs} bill{report.checkedLogs === 1 ? '' : 's'} against{' '}
              {report.checkedAccounts} ledger {report.checkedAccounts === 1 ? 'entry' : 'entries'}{' '}
              in the selected range.
            </p>

            {report.pending.length > 0 ? (
              <section className={styles.card}>
                <div className={styles.cardHead}>
                  <StampPill tone="billing">Pay later</StampPill>
                  <span className={styles.amount}>{fmtCurrency(report.pendingTotal)}</span>
                </div>
                <p className={styles.explain}>
                  {report.pending.length} bill{report.pending.length === 1 ? '' : 's'} still owed.
                  These are <strong>not</strong> missing — a pay-later bill only becomes income when
                  you settle it from the session log.
                </p>
                <ul className={styles.list}>
                  {report.pending.slice(0, 8).map((l) => (
                    <li key={l.id}>
                      {l.guestName} · {l.businessDate} · {fmtCurrency(l.bill)}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {report.missingLedger.length > 0 ? (
              <section className={styles.card}>
                <div className={styles.cardHead}>
                  <StampPill tone="occupied">Not in accounts</StampPill>
                  <span className={styles.amount}>{fmtCurrency(report.missingLedgerTotal)}</span>
                </div>
                <p className={styles.explain}>
                  {report.missingLedger.length} settled bill
                  {report.missingLedger.length === 1 ? '' : 's'} never reached the ledger, so
                  accounts is short by this much. Booking them writes the income entries on each
                  bill&apos;s own business day.
                </p>
                <ul className={styles.list}>
                  {report.missingLedger.slice(0, 8).map((l) => (
                    <li key={l.id}>
                      {l.guestName} · {l.businessDate} · {fmtCurrency(l.bill)}
                    </li>
                  ))}
                </ul>
                <Button onClick={() => void fixLedger()} disabled={fixing !== null}>
                  {fixing === 'ledger' ? 'Booking…' : 'Book them into accounts'}
                </Button>
              </section>
            ) : null}

            {report.missingSnackSales.length > 0 ? (
              <section className={styles.card}>
                <div className={styles.cardHead}>
                  <StampPill tone="occupied">Snacks not in stock ledger</StampPill>
                </div>
                <p className={styles.explain}>
                  {report.missingSnackSales.length} snack line
                  {report.missingSnackSales.length === 1 ? '' : 's'} were billed to a session but
                  never recorded as a sale, so snack analytics under-report. Shelf counts are
                  already correct — only the ledger row is missing.
                </p>
                <ul className={styles.list}>
                  {report.missingSnackSales.slice(0, 8).map((m, i) => (
                    <li key={i}>
                      {m.name} × {m.qty} · {m.log.businessDate} · {fmtCurrency(m.amount)}
                    </li>
                  ))}
                </ul>
                <Button onClick={() => void fixSnacks()} disabled={fixing !== null}>
                  {fixing === 'snacks' ? 'Recording…' : 'Record the sales'}
                </Button>
              </section>
            ) : null}

            {report.zeroBills.length > 0 ? (
              <section className={styles.card}>
                <div className={styles.cardHead}>
                  <StampPill tone="info">No charge</StampPill>
                </div>
                <p className={styles.explain}>
                  {report.zeroBills.length} bill{report.zeroBills.length === 1 ? '' : 's'} came to
                  ₹0 — comped or closed without a charge — so there is no income to book. Nothing is
                  missing from accounts.
                </p>
                <ul className={styles.list}>
                  {report.zeroBills.slice(0, 8).map((l) => (
                    <li key={l.id}>
                      {l.guestName} · {l.businessDate}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {report.orphanLedger.length > 0 ? (
              <section className={styles.card}>
                <div className={styles.cardHead}>
                  <StampPill tone="info">Ledger without a bill</StampPill>
                </div>
                <p className={styles.explain}>
                  {report.orphanLedger.length} income{' '}
                  {report.orphanLedger.length === 1 ? 'entry points' : 'entries point'} at a session
                  log that no longer exists — usually a bill deleted after the fact. Review them in
                  the list below and delete any that shouldn&apos;t be counted.
                </p>
                <ul className={styles.list}>
                  {report.orphanLedger.slice(0, 8).map((a) => (
                    <li key={a.id}>
                      {a.category} · {a.businessDate} · {fmtCurrency(a.amount)}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {clean ? (
              <section className={styles.card}>
                <div className={styles.cardHead}>
                  <StampPill tone="available">Books balance</StampPill>
                </div>
                <p className={styles.explain}>
                  Every settled bill has its income entry, and every billed snack is in the stock
                  ledger.
                </p>
              </section>
            ) : null}
          </>
        ) : null}

        {note ? <p className={styles.note}>{note}</p> : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}

        <div className={styles.actions}>
          <Button variant="ghost" onClick={onClose} disabled={fixing !== null}>
            Close
          </Button>
          <Button variant="secondary" onClick={() => void run()} disabled={busy || fixing !== null}>
            {busy ? 'Checking…' : 'Re-check'}
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
