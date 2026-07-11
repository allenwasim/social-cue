import { useState } from 'react';
import { format } from 'date-fns';
import { Button, Input } from '@/components/ui';
import { fmtCurrency, fmtDuration, priorLegsTotal, round2, sumExtras } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import { requireStation } from '@/lib/stations';
import type { PaymentMethod, Session, SessionLeg } from '@/lib/schemas';
import { openWhatsAppReceipt, type ReceiptInput } from '@/lib/receipt';
import { copyReceiptImageToClipboard } from '@/lib/receiptImage';
import styles from './CheckoutPanel.module.css';

const PAY_ICON: Record<PaymentMethod, string> = {
  cash: '₹',
  card: '⌗',
  online: '⇆',
  mixed: '⇌',
};

interface CheckoutPanelProps {
  session: Session;
  /** Other stopped tables of the same party — settled on this one bill. */
  linkedSessions?: Session[];
  onResume: () => Promise<void>;
  onCheckout: (input: {
    payment?: PaymentMethod;
    /** Free the tables now; the bill stays owed and settles from the log. */
    payLater?: boolean;
    finalBill: number;
    cashAmount?: number;
    onlineAmount?: number;
    remark: string;
  }) => Promise<void>;
  onCancel: () => void;
}

export function CheckoutPanel({
  session,
  linkedSessions = [],
  onResume,
  onCheckout,
  onCancel,
}: CheckoutPanelProps) {
  // The party's tables, first table leading — mirrors the checkout action.
  const tables = [session, ...linkedSessions].sort(
    (a, b) =>
      Number(b.groupPrimary === true) - Number(a.groupPrimary === true) ||
      a.startTime.toMillis() - b.startTime.toMillis(),
  );
  const grouped = tables.length > 1;
  const sessionBill = round2(tables.reduce((acc, t) => acc + t.sessionBill, 0));
  const extrasItems = tables.flatMap((t) => t.extrasItems);
  const extras = sumExtras(extrasItems);
  const combinedBill = round2(sessionBill + extras);
  const minApplied = tables.some((t) => t.minApplied);

  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  // Whole rupees, matching what every card and receipt displays — the paise
  // from pro-rating stay visible on the receipt's "actual total" line only.
  const [finalBill, setFinalBill] = useState(String(Math.round(combinedBill)));
  const [cash, setCash] = useState('');
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState<'resume' | 'checkout' | 'later' | null>(null);
  const [billState, setBillState] = useState<'idle' | 'copied' | 'error'>('idle');
  const [extrasOpen, setExtrasOpen] = useState(false);

  const parsedBill = Number(finalBill);
  const billValid = Number.isFinite(parsedBill) && parsedBill >= 0;

  // For mixed payments the staff enters cash; online is whatever remains.
  const parsedCash = Number(cash);
  const onlineAmount = round2((parsedBill || 0) - (parsedCash || 0));
  const mixedValid =
    payment !== 'mixed' ||
    (billValid && Number.isFinite(parsedCash) && parsedCash >= 0 && parsedCash <= parsedBill);
  const split =
    payment === 'mixed' && mixedValid
      ? { cashAmount: round2(parsedCash || 0), onlineAmount }
      : undefined;

  const priorSec = session.priorLegs.reduce((acc, l) => acc + l.durationSec, 0);
  const finalLegAmount = round2(session.sessionBill - priorLegsTotal(session.priorLegs));
  const finalLegSec = Math.max(0, session.totalSec - priorSec);

  async function checkout() {
    if (!payment || !billValid || !mixedValid) return;
    setBusy('checkout');
    try {
      await onCheckout({ payment, finalBill: parsedBill, ...split, remark });
    } finally {
      setBusy(null);
    }
  }

  async function payLater() {
    if (!billValid) return;
    setBusy('later');
    try {
      await onCheckout({ payLater: true, finalBill: parsedBill, remark });
    } finally {
      setBusy(null);
    }
  }

  async function resume() {
    setBusy('resume');
    try {
      await onResume();
    } finally {
      setBusy(null);
    }
  }

  /** One leg per table of the party, wall-clock bounds included. */
  function partyLegs(): SessionLeg[] {
    return tables.map((t) => ({
      stationId: t.stationId,
      stationType: t.stationType,
      durationSec: t.totalSec,
      amount: t.sessionBill,
      startMs: t.startTime.toMillis(),
      ...(t.stoppedAt ? { endMs: t.stoppedAt.toMillis() } : {}),
    }));
  }

  function receiptLegs(): SessionLeg[] | undefined {
    if (grouped) return partyLegs();
    if (session.priorLegs.length === 0) return undefined;
    return [
      ...session.priorLegs,
      {
        stationId: session.stationId,
        stationType: session.stationType,
        durationSec: finalLegSec,
        amount: finalLegAmount,
      },
    ];
  }

  function receiptInput(): ReceiptInput {
    const legs = receiptLegs();
    const primary = tables[0]!;
    return {
      session: {
        ...session,
        stationId: primary.stationId,
        startTime: primary.startTime,
        totalSec: tables.reduce((acc, t) => acc + t.totalSec, 0),
        sessionBill,
        extras,
        extrasItems,
        minApplied,
        ...(legs ? { legs } : {}),
      },
      finalBill: parsedBill,
      payment: payment!,
      ...split,
      endTime: new Date(),
    };
  }

  function sendOnWhatsApp() {
    if (!payment || !billValid) return;
    openWhatsAppReceipt(receiptInput());
  }

  async function copyBill() {
    if (!payment || !billValid || !mixedValid) return;
    setBillState('idle');
    try {
      await copyReceiptImageToClipboard(receiptInput());
      setBillState('copied');
      setTimeout(() => setBillState('idle'), 2000);
    } catch (err) {
      console.error(err);
      setBillState('error');
      setTimeout(() => setBillState('idle'), 2500);
    }
  }

  return (
    <div className={styles.panel}>
      <dl className={styles.summary}>
        {grouped ? (
          <>
            <p className={styles.legsTitle}>Tables this visit</p>
            {tables.map((t) => (
              <div className={styles.row} key={t.stationId}>
                <dt>
                  {requireStation(t.stationId).label} · {fmtDuration(t.totalSec)}
                  <span className={styles.legTimes}>
                    {' '}
                    ({format(t.startTime.toDate(), 'h:mm a')} –{' '}
                    {t.stoppedAt ? format(t.stoppedAt.toDate(), 'h:mm a') : 'now'})
                  </span>
                </dt>
                <dd className={styles.numeric}>{fmtCurrency(t.sessionBill)}</dd>
              </div>
            ))}
          </>
        ) : session.priorLegs.length > 0 ? (
          <>
            <p className={styles.legsTitle}>Tables this session</p>
            {session.priorLegs.map((leg, i) => (
              <div className={styles.row} key={i}>
                <dt>
                  {requireStation(leg.stationId).label} · {fmtDuration(leg.durationSec)}
                </dt>
                <dd className={styles.numeric}>{fmtCurrency(leg.amount)}</dd>
              </div>
            ))}
            <div className={styles.row}>
              <dt>
                {requireStation(session.stationId).label} · {fmtDuration(finalLegSec)}
              </dt>
              <dd className={styles.numeric}>{fmtCurrency(finalLegAmount)}</dd>
            </div>
          </>
        ) : (
          <div className={styles.row}>
            <dt>Time</dt>
            <dd className={styles.numeric}>{fmtCurrency(session.sessionBill)}</dd>
          </div>
        )}
        {extrasItems.length > 0 ? (
          <>
            <div
              role="button"
              tabIndex={0}
              className={`${styles.row} ${styles.extrasToggle}`}
              onClick={() => setExtrasOpen((v) => !v)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setExtrasOpen((v) => !v);
                }
              }}
              aria-expanded={extrasOpen}
            >
              <dt>
                <span className={styles.chevron} data-open={extrasOpen} aria-hidden="true">
                  ▸
                </span>{' '}
                Extras ({extrasItems.length})
              </dt>
              <dd className={styles.numeric}>{fmtCurrency(extras)}</dd>
            </div>
            {extrasOpen
              ? extrasItems.map((item) => (
                  <div className={`${styles.row} ${styles.extraItem}`} key={item.id}>
                    <dt>
                      {item.name}
                      {item.qty && item.qty > 1 ? ` × ${item.qty}` : ''}
                    </dt>
                    <dd className={styles.numeric}>{fmtCurrency(item.amount)}</dd>
                  </div>
                ))
              : null}
          </>
        ) : (
          <div className={styles.row}>
            <dt>Extras</dt>
            <dd className={styles.numeric}>{fmtCurrency(extras)}</dd>
          </div>
        )}
        {minApplied ? (
          <p className={styles.minHint}>Minimum charge applied (60% of the hourly rate).</p>
        ) : null}
      </dl>

      <fieldset className={styles.payment}>
        <legend>Payment</legend>
        {(['cash', 'card', 'online', 'mixed'] as const).map((p) => (
          <button
            key={p}
            type="button"
            className={`${styles.payOption} ${payment === p ? styles.payOptionActive : ''}`}
            onClick={() => setPayment(p)}
            aria-pressed={payment === p}
          >
            <span className={styles.payIcon}>{PAY_ICON[p]}</span>
            <span>{labelPayment(p)}</span>
          </button>
        ))}
      </fieldset>

      <Input
        label="Final amount (₹)"
        value={finalBill}
        inputMode="decimal"
        onChange={(e) => setFinalBill(e.target.value)}
        error={billValid ? undefined : 'Enter a non-negative number'}
      />

      {payment === 'mixed' ? (
        <div className={styles.mixedRow}>
          <Input
            label="Cash (₹)"
            value={cash}
            inputMode="decimal"
            onChange={(e) => setCash(e.target.value)}
            error={mixedValid ? undefined : 'Cash must be between 0 and the total'}
          />
          <Input label="Online (₹)" value={mixedValid ? String(onlineAmount) : '—'} readOnly />
        </div>
      ) : null}

      <Input label="Remark (optional)" value={remark} onChange={(e) => setRemark(e.target.value)} />

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onCancel} disabled={busy !== null}>
          Close
        </Button>
        <Button variant="secondary" onClick={() => void resume()} disabled={busy !== null}>
          {busy === 'resume' ? 'Resuming…' : grouped ? 'Continue all tables' : 'Continue session'}
        </Button>
        <Button
          variant="secondary"
          onClick={() => void copyBill()}
          disabled={!payment || !billValid || !mixedValid}
          title="Copy the bill image to your clipboard so you can paste it into WhatsApp"
        >
          {billState === 'copied'
            ? 'Bill copied ✓'
            : billState === 'error'
              ? 'Copy failed'
              : 'Copy bill'}
        </Button>
        <Button
          variant="secondary"
          onClick={sendOnWhatsApp}
          disabled={!payment || !billValid || !mixedValid}
        >
          WhatsApp
        </Button>
        <Button
          variant="secondary"
          onClick={() => void payLater()}
          disabled={!billValid || busy !== null}
          title="Frees the table now — the bill stays owed and is settled later from the session log"
        >
          {busy === 'later' ? 'Saving…' : 'Pay later'}
        </Button>
        <Button
          onClick={() => void checkout()}
          disabled={!payment || !billValid || !mixedValid || busy !== null}
        >
          {busy === 'checkout' ? 'Confirming…' : `Confirm · ${fmtCurrency(parsedBill || 0)}`}
        </Button>
      </div>
    </div>
  );
}
