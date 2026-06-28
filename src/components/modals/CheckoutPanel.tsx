import { useState } from 'react';
import { Button, Input } from '@/components/ui';
import { fmtCurrency, fmtDuration, priorLegsTotal, round2 } from '@/lib/billing';
import { labelPayment } from '@/lib/payments';
import { requireStation } from '@/lib/stations';
import type { PaymentMethod, Session } from '@/lib/schemas';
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
  onResume: () => Promise<void>;
  onCheckout: (input: {
    payment: PaymentMethod;
    finalBill: number;
    cashAmount?: number;
    onlineAmount?: number;
    remark: string;
  }) => Promise<void>;
  onCancel: () => void;
}

export function CheckoutPanel({ session, onResume, onCheckout, onCancel }: CheckoutPanelProps) {
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const [finalBill, setFinalBill] = useState(String(session.bill));
  const [cash, setCash] = useState('');
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState<'resume' | 'checkout' | null>(null);
  const [billState, setBillState] = useState<'idle' | 'copied' | 'error'>('idle');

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

  async function resume() {
    setBusy('resume');
    try {
      await onResume();
    } finally {
      setBusy(null);
    }
  }

  function sendOnWhatsApp() {
    if (!payment || !billValid) return;
    const legs =
      session.priorLegs.length > 0
        ? [
            ...session.priorLegs,
            {
              stationId: session.stationId,
              stationType: session.stationType,
              durationSec: finalLegSec,
              amount: finalLegAmount,
            },
          ]
        : undefined;
    openWhatsAppReceipt(receiptInput(legs));
  }

  function receiptInput(legs: ReceiptInput['session']['legs']): ReceiptInput {
    return {
      session: { ...session, ...(legs ? { legs } : {}) },
      finalBill: parsedBill,
      payment: payment!,
      ...split,
      endTime: new Date(),
    };
  }

  async function copyBill() {
    if (!payment || !billValid || !mixedValid) return;
    const legs =
      session.priorLegs.length > 0
        ? [
            ...session.priorLegs,
            {
              stationId: session.stationId,
              stationType: session.stationType,
              durationSec: finalLegSec,
              amount: finalLegAmount,
            },
          ]
        : undefined;
    setBillState('idle');
    try {
      await copyReceiptImageToClipboard(receiptInput(legs));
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
        {session.priorLegs.length > 0 ? (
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
        <div className={styles.row}>
          <dt>Extras</dt>
          <dd className={styles.numeric}>{fmtCurrency(session.extras)}</dd>
        </div>
        {session.minApplied ? (
          <p className={styles.minHint}>Minimum charge applied (session under 30 min).</p>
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
          {busy === 'resume' ? 'Resuming…' : 'Continue session'}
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
          onClick={() => void checkout()}
          disabled={!payment || !billValid || !mixedValid || busy !== null}
        >
          {busy === 'checkout' ? 'Confirming…' : `Confirm · ${fmtCurrency(parsedBill || 0)}`}
        </Button>
      </div>
    </div>
  );
}
