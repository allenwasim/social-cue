import { format } from 'date-fns';
import { consolidateExtras, fmtCurrency, fmtDuration } from './billing';
import { labelPayment, paymentSplit } from './payments';
import type { PaymentMethod, Session, SessionLeg } from './schemas';
import { requireStation } from './stations';

/** Both `Session` and `SessionLog` satisfy this. */
export type ReceiptSession = Pick<
  Session,
  | 'stationId'
  | 'guestName'
  | 'guestPhone'
  | 'startTime'
  | 'totalSec'
  | 'sessionBill'
  | 'extras'
  | 'extrasItems'
  | 'minApplied'
> & {
  /** Per-table breakdown when the guest moved between stations in one session. */
  legs?: SessionLeg[];
};

export interface ReceiptInput {
  session: ReceiptSession;
  finalBill: number;
  payment: PaymentMethod;
  /** Cash / online split, present only when `payment === 'mixed'`. */
  cashAmount?: number | undefined;
  onlineAmount?: number | undefined;
  endTime: Date;
}

/**
 * The short text we drop into the WhatsApp chat. The itemised bill travels as a
 * pasted image ({@link renderReceiptImage}), so the message stays a simple note.
 */
export function buildShortMessage(): string {
  return 'Thanks for visiting THE SOCIAL CUE — see you again soon! 🎱';
}

export function buildWhatsAppReceipt({
  session,
  finalBill,
  payment,
  cashAmount,
  onlineAmount,
  endTime,
}: ReceiptInput): string {
  const station = requireStation(session.stationId);
  const legs = session.legs && session.legs.length > 1 ? session.legs : null;
  // A multi-table visit starts at its earliest table and its headline
  // duration is the wall-clock window — per-table times live on the rows
  // (summing them would print "3 hours" inside a 2-hour evening).
  const startMs = legs
    ? Math.min(...legs.map((l) => l.startMs ?? session.startTime.toDate().getTime()))
    : session.startTime.toDate().getTime();
  const durationSec = legs
    ? Math.max(0, Math.floor((endTime.getTime() - startMs) / 1000))
    : session.totalSec;
  const start = format(new Date(startMs), 'd MMM, h:mm a');
  const end = format(endTime, 'h:mm a');
  const firstName = session.guestName.split(' ')[0] ?? session.guestName;

  const lines: string[] = [];
  lines.push(`🎱 *THE SOCIAL CUE* — Calicut`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`Hi ${firstName}, thanks for hanging out today.`);
  lines.push(``);
  lines.push(`🕒 ${start} → ${end}  (${fmtDuration(durationSec)})`);
  lines.push(``);
  if (legs) {
    lines.push(`🎮 *Tables this session*`);
    for (const leg of legs) {
      const when =
        leg.startMs != null && leg.endMs != null
          ? ` (${format(new Date(leg.startMs), 'h:mm a')} – ${format(new Date(leg.endMs), 'h:mm a')})`
          : '';
      lines.push(
        `• *${requireStation(leg.stationId).label}*  ${fmtDuration(leg.durationSec)}${when}  —  ${fmtCurrency(leg.amount)}`,
      );
    }
    lines.push(``);
    lines.push(`Tables subtotal   ${fmtCurrency(session.sessionBill)}`);
  } else {
    lines.push(`📍 *${station.label}*`);
    lines.push(`Time     ${fmtCurrency(session.sessionBill)}`);
  }
  if (session.extras > 0) {
    lines.push(`Extras   ${fmtCurrency(session.extras)}`);
    for (const item of consolidateExtras(session.extrasItems)) {
      lines.push(
        `  • ${item.qty > 1 ? `${item.name} × ${item.qty}` : item.name} — ${fmtCurrency(item.amount)}`,
      );
    }
  }
  if (session.minApplied) {
    lines.push(`_Minimum charge applied (60% of the hourly rate)._`);
  }
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`*TOTAL  ${fmtCurrency(finalBill)}*  (${labelPayment(payment)})`);
  if (payment === 'mixed') {
    const split = paymentSplit({ payment, amount: finalBill, cashAmount, onlineAmount });
    lines.push(`Cash ${fmtCurrency(split.cash)} · Online ${fmtCurrency(split.online)}`);
  }
  lines.push(``);
  lines.push(`Your stamp card is waiting — come back soon. 🎲🎮`);
  return lines.join('\n');
}

const DEFAULT_COUNTRY_CODE = '91';

export function normalizeWhatsAppNumber(raw: string | undefined): string {
  let digits = (raw ?? '').replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (/^[6-9]\d{9}$/.test(digits)) {
    return DEFAULT_COUNTRY_CODE + digits;
  }
  return digits;
}

export function whatsAppUrl(phone: string | undefined, text: string): string {
  return `https://wa.me/${normalizeWhatsAppNumber(phone)}?text=${encodeURIComponent(text)}`;
}

/**
 * Opens WhatsApp with the receipt text pre-typed to the guest's number.
 *
 * Uses a synthetic anchor click rather than `window.open` because:
 *  - PWAs on iOS silently block popups; a real anchor click navigates fine.
 *  - In-app browsers (Instagram, FB) treat anchor target=_blank as "open
 *    in default browser" which then forwards to WhatsApp.
 *  - Chrome/Firefox popup blockers don't intercept anchor clicks.
 */
export function openWhatsAppReceipt(input: ReceiptInput): void {
  const text = buildShortMessage();
  const url = whatsAppUrl(input.session.guestPhone, text);

  if (typeof document === 'undefined') return;

  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
  }
}
