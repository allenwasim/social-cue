import { useMemo, useState } from 'react';
import { DateRangeFilter, StampCard } from '@/components/ui';
import { useDateRangeRows } from '@/hooks/useDateRangeRows';
import { summarize, summarizeStock } from '@/lib/analytics';
import { fmtCurrency, fmtDuration } from '@/lib/billing';
import { presetRange } from '@/lib/dateRange';
import {
  sessionLogSchema,
  stockMovementSchema,
  type SessionLog,
  type StationType,
  type StockMovement,
} from '@/lib/schemas';
import styles from './AnalyticsPage.module.css';

export function AnalyticsPage() {
  const [range, setRange] = useState(() => presetRange('30d'));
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
  const summary = useMemo(() => summarize(rows), [rows]);

  const { rows: movements } = useDateRangeRows<StockMovement>({
    collectionPath: 'stockMovements',
    orderByField: 'createdAt',
    orderByDir: 'desc',
    parse: (id, data) => {
      const parsed = stockMovementSchema.safeParse({ ...data, id });
      return parsed.success ? parsed.data : undefined;
    },
    range,
  });
  const stock = useMemo(() => summarizeStock(movements), [movements]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Analytics</h1>
          <p className={styles.lede}>
            {loading ? 'Loading…' : `${summary.totalSessions} sessions in range.`}
          </p>
        </div>
      </header>

      <DateRangeFilter value={range} onChange={setRange} />

      <section className={styles.statRow}>
        <BigStat label="Total revenue" value={fmtCurrency(summary.totalRevenue)} />
        <BigStat label="Sessions" value={String(summary.totalSessions)} />
        <BigStat label="Avg duration" value={fmtDuration(summary.avgDurationSec)} />
      </section>

      <section className={styles.grid}>
        <StampCard accent="green">
          <h2 className={styles.cardHeading}>Revenue by station type</h2>
          <ul className={styles.kv}>
            {(['ps4', 'board', 'pool'] as StationType[]).map((t) => (
              <li key={t}>
                <span>{t.toUpperCase()}</span>
                <span className={styles.numeric}>
                  {fmtCurrency(summary.byType[t].revenue)}{' '}
                  <em className={styles.muted}>· {summary.byType[t].sessions} sessions</em>
                </span>
              </li>
            ))}
          </ul>
        </StampCard>

        <StampCard accent="purple">
          <h2 className={styles.cardHeading}>Payment mix</h2>
          <p className={styles.cardNote}>Money collected by method (mixed bills split in).</p>
          <ul className={styles.kv}>
            {(['cash', 'card', 'online'] as const).map((p) => (
              <li key={p}>
                <span>{p === 'cash' ? 'Cash' : p === 'card' ? 'Card' : 'Online'}</span>
                <span className={styles.numeric}>
                  {fmtCurrency(summary.byPayment[p].amount)}{' '}
                  <em className={styles.muted}>· {summary.byPayment[p].count}</em>
                </span>
              </li>
            ))}
            {summary.mixedCount > 0 ? (
              <li>
                <span>Mixed bills</span>
                <span className={styles.numeric}>
                  <em className={styles.muted}>{summary.mixedCount} split</em>
                </span>
              </li>
            ) : null}
          </ul>
        </StampCard>

        <StampCard accent="orange">
          <h2 className={styles.cardHeading}>Large table (Board 1)</h2>
          <ul className={styles.kv}>
            <li>
              <span>Split (halves)</span>
              <span className={styles.numeric}>{fmtCurrency(summary.largeTableSplit.split)}</span>
            </li>
            <li>
              <span>Full (one table)</span>
              <span className={styles.numeric}>{fmtCurrency(summary.largeTableSplit.full)}</span>
            </li>
          </ul>
        </StampCard>

        <StampCard accent="paper" className={styles.wide}>
          <h2 className={styles.cardHeading}>Revenue by hour</h2>
          <HourChart byHour={summary.byHour} />
        </StampCard>

        <StampCard accent="paper" className={styles.wide}>
          <h2 className={styles.cardHeading}>Revenue by weekday</h2>
          <WeekdayChart byWeekday={summary.byWeekday} />
        </StampCard>

        <StampCard accent="green" className={styles.wide}>
          <h2 className={styles.cardHeading}>Snack sales</h2>
          {stock.unitsSold === 0 ? (
            <p className={styles.empty}>No snacks sold in this range.</p>
          ) : (
            <>
              <ul className={styles.kv}>
                <li>
                  <span>Revenue</span>
                  <span className={styles.numeric}>{fmtCurrency(stock.totalRevenue)}</span>
                </li>
                <li>
                  <span>Units sold</span>
                  <span className={styles.numeric}>{stock.unitsSold}</span>
                </li>
                <li>
                  <span>In sessions · counter</span>
                  <span className={styles.numeric}>
                    {fmtCurrency(stock.bySource.session)} · {fmtCurrency(stock.bySource.standalone)}
                  </span>
                </li>
              </ul>
              <p className={styles.cardNote}>Top sellers</p>
              <ul className={styles.kv}>
                {stock.byItem.slice(0, 5).map((it) => (
                  <li key={it.name}>
                    <span>{it.name}</span>
                    <span className={styles.numeric}>
                      {fmtCurrency(it.revenue)} <em className={styles.muted}>· {it.units}</em>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </StampCard>

        <StampCard accent="yellow" className={styles.wide}>
          <h2 className={styles.cardHeading}>Top 5 guests</h2>
          {summary.topGuests.length === 0 ? (
            <p className={styles.empty}>No sessions yet.</p>
          ) : (
            <ul className={styles.kv}>
              {summary.topGuests.map((g) => (
                <li key={g.name}>
                  <span>{g.name}</span>
                  <span className={styles.numeric}>
                    {fmtCurrency(g.total)} <em className={styles.muted}>· {g.count}</em>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </StampCard>
      </section>
    </div>
  );
}

function BigStat({ label, value }: { label: string; value: string }) {
  return (
    <StampCard accent="ink" className={styles.bigStat}>
      <p className={styles.bigLabel}>{label}</p>
      <p className={styles.bigValue}>{value}</p>
    </StampCard>
  );
}

function HourChart({ byHour }: { byHour: number[] }) {
  const max = Math.max(1, ...byHour);
  return (
    <ol className={styles.chart}>
      {byHour.map((v, h) => (
        <li key={h} className={styles.bar} title={`${h}:00 · ${fmtCurrency(v)}`}>
          <span className={styles.barFill} style={{ height: `${(v / max) * 100}%` }} />
          <span className={styles.barLabel}>{h}</span>
        </li>
      ))}
    </ol>
  );
}

function WeekdayChart({ byWeekday }: { byWeekday: number[] }) {
  const labels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const max = Math.max(1, ...byWeekday);
  return (
    <ol className={styles.chart}>
      {byWeekday.map((v, i) => (
        <li key={i} className={styles.bar} title={`${labels[i]} · ${fmtCurrency(v)}`}>
          <span className={styles.barFill} style={{ height: `${(v / max) * 100}%` }} />
          <span className={styles.barLabel}>{labels[i]}</span>
        </li>
      ))}
    </ol>
  );
}
