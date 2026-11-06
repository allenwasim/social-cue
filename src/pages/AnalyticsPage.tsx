import { useMemo, useState } from 'react';
import { DateRangeFilter, StampCard } from '@/components/ui';
import { usePagedRows } from '@/hooks/usePagedRows';
import { summarize, summarizeMoney, summarizeStock } from '@/lib/analytics';
import { fmtCurrency, fmtDuration, round2 } from '@/lib/billing';
import { presetRange } from '@/lib/dateRange';
import {
  accountSchema,
  sessionLogSchema,
  stockMovementSchema,
  type Account,
  type SessionLog,
  type StationType,
  type StockMovement,
} from '@/lib/schemas';
import styles from './AnalyticsPage.module.css';

export function AnalyticsPage() {
  const [range, setRange] = useState(() => presetRange('month'));
  const { rows, loading, total } = usePagedRows<SessionLog>({
    collectionPath: 'sessionLog',
    fetchAll: true,
    parse: (id, data) => {
      const parsed = sessionLogSchema.safeParse({ ...data, id });
      return parsed.success ? parsed.data : undefined;
    },
    range,
  });
  const summary = useMemo(() => summarize(rows), [rows]);

  // Money comes from the ledger — the same rows and the same sums as Accounts.
  const {
    rows: accounts,
    loading: accountsLoading,
    total: accountsTotal,
  } = usePagedRows<Account>({
    collectionPath: 'accounts',
    fetchAll: true,
    parse: (id, data) => {
      const parsed = accountSchema.safeParse({ ...data, id });
      return parsed.success ? parsed.data : undefined;
    },
    range,
  });
  const money = useMemo(() => summarizeMoney(accounts, rows), [accounts, rows]);

  const { rows: movements } = usePagedRows<StockMovement>({
    collectionPath: 'stockMovements',
    fetchAll: true,
    parse: (id, data) => {
      const parsed = stockMovementSchema.safeParse({ ...data, id });
      return parsed.success ? parsed.data : undefined;
    },
    range,
  });
  const stock = useMemo(() => summarizeStock(movements), [movements]);

  const busy = loading || accountsLoading;
  // The range reads are capped; say so rather than under-report quietly.
  const capped =
    (total != null && total > rows.length) ||
    (accountsTotal != null && accountsTotal > accounts.length);
  // Every session bill is either paid (a ledger row) or still owed; anything
  // left over means the bills and the ledger disagree.
  const unbooked = round2(summary.totalRevenue - money.incomeBySource.session - money.unpaid);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Analytics</h1>
          <p className={styles.lede}>
            {busy
              ? 'Loading…'
              : capped
                ? 'This range holds more entries than load at once — narrow the dates for full totals.'
                : `${summary.totalSessions} sessions in range.`}
          </p>
        </div>
      </header>

      <DateRangeFilter showMonthPicker value={range} onChange={setRange} />

      {!busy && !capped && unbooked !== 0 ? (
        <p className={styles.warning} role="alert">
          Session bills and the ledger differ by {fmtCurrency(Math.abs(unbooked))} in this range.
          Run Books check on Accounts to find the entries.
        </p>
      ) : null}

      <section className={styles.statRow} aria-label="Money">
        <BigStat label="Income" value={fmtCurrency(money.income)} />
        <BigStat label="Expense" value={fmtCurrency(money.expense)} />
        <BigStat label="Profit" value={fmtCurrency(money.profit)} />
      </section>

      <section className={styles.grid}>
        <StampCard accent="purple">
          <h2 className={styles.cardHeading}>Collected</h2>
          <p className={styles.cardNote}>Income by payment method (mixed bills split in).</p>
          <ul className={styles.kv}>
            <li>
              <span>Cash</span>
              <span className={styles.numeric}>{fmtCurrency(money.cash)}</span>
            </li>
            <li>
              <span>Online</span>
              <span className={styles.numeric}>{fmtCurrency(money.online)}</span>
            </li>
            <li>
              <span>Unpaid bills</span>
              <span className={styles.numeric}>
                {fmtCurrency(money.unpaid)} <em className={styles.muted}>· {money.unpaidCount}</em>
              </span>
            </li>
          </ul>
        </StampCard>

        <StampCard accent="green">
          <h2 className={styles.cardHeading}>Income by source</h2>
          <ul className={styles.kv}>
            <li>
              <span>Sessions</span>
              <span className={styles.numeric}>{fmtCurrency(money.incomeBySource.session)}</span>
            </li>
            <li>
              <span>Counter snacks</span>
              <span className={styles.numeric}>{fmtCurrency(money.incomeBySource.stock)}</span>
            </li>
            <li>
              <span>Other income</span>
              <span className={styles.numeric}>{fmtCurrency(money.incomeBySource.manual)}</span>
            </li>
          </ul>
        </StampCard>

        <StampCard accent="ink">
          <h2 className={styles.cardHeading}>Sessions</h2>
          <ul className={styles.kv}>
            <li>
              <span>Played</span>
              <span className={styles.numeric}>{summary.totalSessions}</span>
            </li>
            <li>
              <span>Avg duration</span>
              <span className={styles.numeric}>{fmtDuration(summary.avgDurationSec)}</span>
            </li>
          </ul>
        </StampCard>

        <StampCard accent="green">
          <h2 className={styles.cardHeading}>Session bills by station type</h2>
          <p className={styles.cardNote}>
            {fmtCurrency(summary.totalRevenue)} billed: {fmtCurrency(money.incomeBySource.session)}{' '}
            paid, {fmtCurrency(money.unpaid)} unpaid.
          </p>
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
          <h2 className={styles.cardHeading}>Session bills by hour</h2>
          <HourChart byHour={summary.byHour} />
        </StampCard>

        <StampCard accent="paper" className={styles.wide}>
          <h2 className={styles.cardHeading}>Session bills by weekday</h2>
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
    <div
      className={styles.chartScroll}
      role="region"
      aria-label="Hourly session revenue"
      tabIndex={0}
    >
      <ol className={`${styles.chart} ${styles.hourChart}`}>
        {byHour.map((v, h) => (
          <li key={h} className={styles.bar} title={`${h}:00 · ${fmtCurrency(v)}`}>
            <span className={styles.barFill} style={{ height: `${(v / max) * 100}%` }} />
            <span className={styles.barLabel}>{h}</span>
          </li>
        ))}
      </ol>
    </div>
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
