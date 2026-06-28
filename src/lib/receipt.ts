import { format } from 'date-fns';
import { fmtCurrency, fmtDuration } from './billing';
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
 * The short text we drop into the WhatsApp chat. The itemised bill now travels
 * as a pasted image ({@link renderReceiptImage}), so the message stays warm and
 * brief rather than repeating every line.
 */
export function buildShortMessage(session: Pick<ReceiptSession, 'guestName'>): string {
  const firstName = session.guestName.split(' ')[0] ?? session.guestName;
  return `Hi ${firstName}, thanks for hanging out at THE SOCIAL CUE today — your bill is attached. Visit us again soon! 🎱🎲`;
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
  const start = format(session.startTime.toDate(), 'd MMM, h:mm a');
  const end = format(endTime, 'h:mm a');
  const firstName = session.guestName.split(' ')[0] ?? session.guestName;
  const legs = session.legs && session.legs.length > 1 ? session.legs : null;

  const lines: string[] = [];
  lines.push(`🎱 *THE SOCIAL CUE* — Calicut`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`Hi ${firstName}, thanks for hanging out today.`);
  lines.push(``);
  lines.push(`🕒 ${start} → ${end}  (${fmtDuration(session.totalSec)})`);
  lines.push(``);
  if (legs) {
    lines.push(`🎮 *Tables this session*`);
    for (const leg of legs) {
      lines.push(
        `• *${requireStation(leg.stationId).label}*  ${fmtDuration(leg.durationSec)}  —  ${fmtCurrency(leg.amount)}`,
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
    for (const item of session.extrasItems) {
      lines.push(`  • ${item.name} — ${fmtCurrency(item.amount)}`);
    }
  }
  if (session.minApplied) {
    lines.push(`_Minimum charge applied (session under 30 min)._`);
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
  const text = buildShortMessage(input.session);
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
