import { useState } from 'react';
import { Button, Input } from '@/components/ui';
import { fmtCurrency } from '@/lib/billing';
import type { PaymentMethod, Session } from '@/lib/schemas';
import { copyLogoToClipboard, openWhatsAppReceipt } from '@/lib/receipt';
import styles from './CheckoutPanel.module.css';

interface CheckoutPanelProps {
  session: Session;
  onResume: () => Promise<void>;
  onCheckout: (input: {
    payment: PaymentMethod;
    finalBill: number;
    remark: string;
  }) => Promise<void>;
  onCancel: () => void;
}

export function CheckoutPanel({ session, onResume, onCheckout, onCancel }: CheckoutPanelProps) {
  const [payment, setPayment] = useState<PaymentMethod | null>(null);
  const [finalBill, setFinalBill] = useState(String(session.bill));
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState<'resume' | 'checkout' | null>(null);
  const [logoState, setLogoState] = useState<'idle' | 'copied' | 'error'>('idle');

  const parsedBill = Number(finalBill);
  const billValid = Number.isFinite(parsedBill) && parsedBill >= 0;

  async function checkout() {
    if (!payment || !billValid) return;
    setBusy('checkout');
    try {
      await onCheckout({ payment, finalBill: parsedBill, remark });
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
    openWhatsAppReceipt({
      session,
      finalBill: parsedBill,
      payment,
      endTime: new Date(),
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
    <div className={styles.panel}>
      <dl className={styles.summary}>
        <div className={styles.row}>
          <dt>Time</dt>
          <dd className={styles.numeric}>{fmtCurrency(session.sessionBill)}</dd>
        </div>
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
        {(['cash', 'card', 'online'] as const).map((p) => (
          <button
            key={p}
            type="button"
            className={`${styles.payOption} ${payment === p ? styles.payOptionActive : ''}`}
            onClick={() => setPayment(p)}
            aria-pressed={payment === p}
          >
            <span className={styles.payIcon}>{p === 'cash' ? '₹' : p === 'card' ? '⌗' : '⇆'}</span>
            <span>{p === 'cash' ? 'Cash' : p === 'card' ? 'Card' : 'Online'}</span>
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
          onClick={() => void copyLogo()}
          title="Copy the logo image to your clipboard so you can paste it into WhatsApp"
        >
          {logoState === 'copied'
            ? 'Logo copied ✓'
            : logoState === 'error'
              ? 'Copy failed'
              : 'Copy logo'}
        </Button>
        <Button variant="secondary" onClick={sendOnWhatsApp} disabled={!payment || !billValid}>
          WhatsApp
        </Button>
        <Button onClick={() => void checkout()} disabled={!payment || !billValid || busy !== null}>
          {busy === 'checkout' ? 'Confirming…' : `Confirm · ${fmtCurrency(parsedBill || 0)}`}
        </Button>
      </div>
    </div>
  );
}
