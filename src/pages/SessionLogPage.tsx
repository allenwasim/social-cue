import { useMemo, useState } from 'react';
import { format } from 'date-fns';
import { Button, DateRangeFilter, StampCard, StampPill } from '@/components/ui';
import { useDateRangeRows } from '@/hooks/useDateRangeRows';
import { downloadXlsx } from '@/lib/exportXlsx';
import { fmtCurrency, fmtDuration } from '@/lib/billing';
import { requireStation } from '@/lib/stations';
import { presetRange } from '@/lib/dateRange';
import { copyLogoToClipboard, openWhatsAppReceipt } from '@/lib/receipt';
import { sessionLogSchema, type SessionLog } from '@/lib/schemas';
import styles from './SessionLogPage.module.css';

export function SessionLogPage() {
  const [range, setRange] = useState(() => presetRange('7d'));
  const { rows, loading } = useDateRangeRows<SessionLog>({
    collectionPath: 'sessionLog',
    orderByField: 'startTime',
    orderByDir: 'desc',
    parse: (id, data) => {
      const parsed = sessionLogSchema.safeParse({ ...data, id });
      return parsed.success ? parsed.data : undefined;
    },
    range,
  });

  const grouped = useMemo(() => groupByDay(rows), [rows]);

  function exportAll() {
    const data = rows.map((r) => ({
      Date: r.businessDate,
      Station: requireStation(r.stationId).label,
      Guest: r.guestName,
      Phone: r.guestPhone ?? '',
      Start: format(r.startTime.toDate(), 'yyyy-MM-dd HH:mm'),
      End: format(r.endTime.toDate(), 'yyyy-MM-dd HH:mm'),
      'Duration (min)': Math.round(r.durationSec / 60),
      'Rate (₹/hr)': r.rateSnapshot,
      Session: r.sessionBill,
      Extras: r.extras,
      Total: r.bill,
      'Min applied': r.minApplied ? 'yes' : '',
      Payment: r.payment,
      Remark: r.remark,
      'Table mode': r.tableMode ?? '',
    }));
    const stamp = `${format(range.from, 'yyyy-MM-dd')}_to_${format(range.to, 'yyyy-MM-dd')}`;
    downloadXlsx(data, `session-log_${stamp}.xlsx`);
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Session log</h1>
          <p className={styles.lede}>
            {loading
              ? 'Loading…'
              : `${rows.length} session${rows.length === 1 ? '' : 's'} in range.`}
          </p>
        </div>
        <Button variant="secondary" onClick={exportAll} disabled={rows.length === 0}>
          Export .xlsx
        </Button>
      </header>

      <DateRangeFilter value={range} onChange={setRange} />

      {grouped.length === 0 && !loading ? (
        <p className={styles.empty}>No sessions logged in this range.</p>
      ) : null}

      {grouped.map(({ day, entries, total }) => (
        <div key={day} className={styles.dayBlock}>
          <header className={styles.dayHeader}>
            <h3>{format(new Date(day), 'EEE, d MMM yyyy')}</h3>
            <span className={styles.dayTotal}>{fmtCurrency(total)}</span>
          </header>
          <ul className={styles.entries}>
            {entries.map((r) => (
              <li key={r.id}>
                <Entry row={r} />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function Entry({ row }: { row: SessionLog }) {
  const station = requireStation(row.stationId);
  const [logoState, setLogoState] = useState<'idle' | 'copied' | 'error'>('idle');

  function sendOnWhatsApp() {
    openWhatsAppReceipt({
      session: {
        stationId: row.stationId,
        guestName: row.guestName,
        ...(row.guestPhone ? { guestPhone: row.guestPhone } : {}),
        startTime: row.startTime,
        totalSec: row.durationSec,
        sessionBill: row.sessionBill,
        extras: row.extras,
        extrasItems: row.extrasItems,
        minApplied: row.minApplied,
      },
      finalBill: row.bill,
      payment: row.payment,
      endTime: row.endTime.toDate(),
    });
  }

  async function copyLogo() {
    setLogoState('idle');
    try {
      await copyLogoToClipboard();
      setLogoState('copied');
      setTimeout(() => setLogoState('idle'), 2000);
    } catch (err) {
      console.error(err);
      setLogoState('error');
      setTimeout(() => setLogoState('idle'), 2500);
    }
  }

  return (
    <StampCard accent="paper" padded={false} className={styles.entry}>
      <div className={styles.entryBody}>
        <div className={styles.entryLead}>
          <p className={styles.entryGuest}>{row.guestName}</p>
          <p className={styles.entryMeta}>
            {station.label} · {format(row.startTime.toDate(), 'h:mm a')} →{' '}
            {format(row.endTime.toDate(), 'h:mm a')} · {fmtDuration(row.durationSec)}
          </p>
        </div>
        <div className={styles.entryRight}>
          <StampPill tone="info">{labelPayment(row.payment)}</StampPill>
          <span className={styles.entryAmount}>{fmtCurrency(row.bill)}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void copyLogo()}
            title="Copy the logo image to your clipboard"
          >
            {logoState === 'copied' ? 'Copied ✓' : logoState === 'error' ? 'Failed' : 'Logo'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={sendOnWhatsApp}
            title="Open WhatsApp with the receipt pre-typed"
          >
            WhatsApp
          </Button>
        </div>
      </div>
      {row.remark ? <p className={styles.remark}>{row.remark}</p> : null}
    </StampCard>
  );
}

function labelPayment(p: SessionLog['payment']): string {
  return p === 'cash' ? 'Cash' : p === 'card' ? 'Card' : 'Online';
}

interface DayGroup {
  day: string;
  entries: SessionLog[];
  total: number;
}

function groupByDay(rows: SessionLog[]): DayGroup[] {
  const dayMap = new Map<string, SessionLog[]>();
  for (const r of rows) {
    const list = dayMap.get(r.businessDate) ?? [];
    list.push(r);
    dayMap.set(r.businessDate, list);
  }
  const days: DayGroup[] = [];
  for (const [day, entries] of dayMap) {
    entries.sort((a, b) => b.startTime.toMillis() - a.startTime.toMillis());
    days.push({
      day,
      entries,
      total: entries.reduce((acc, r) => acc + r.bill, 0),
    });
  }
  days.sort((a, b) => (a.day < b.day ? 1 : -1));
  return days;
}
