import { format } from 'date-fns';
import { fmtCurrency, fmtDuration } from './billing';
import type { PaymentMethod, Session } from './schemas';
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
>;

export interface ReceiptInput {
  session: ReceiptSession;
  finalBill: number;
  payment: PaymentMethod;
  endTime: Date;
}

export function buildWhatsAppReceipt({
  session,
  finalBill,
  payment,
  endTime,
}: ReceiptInput): string {
  const station = requireStation(session.stationId);
  const start = format(session.startTime.toDate(), 'd MMM, h:mm a');
  const end = format(endTime, 'h:mm a');
  const firstName = session.guestName.split(' ')[0] ?? session.guestName;

  const lines: string[] = [];
  lines.push(`🎱 *THE SOCIAL CUE* — Calicut`);
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`Hi ${firstName}, thanks for hanging out today.`);
  lines.push(``);
  lines.push(`📍 *${station.label}*`);
  lines.push(`🕒 ${start} → ${end}  (${fmtDuration(session.totalSec)})`);
  lines.push(``);
  lines.push(`Time     ${fmtCurrency(session.sessionBill)}`);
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
  const text = buildWhatsAppReceipt(input);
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

/**
 * Copies the brand logo PNG to the system clipboard so the staff can paste it
 * into the WhatsApp chat that just opened. Requires a user gesture (it must
 * be called from a click handler).
 */
export async function copyLogoToClipboard(): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.clipboard?.write) {
    throw new Error('Your browser does not support copying images to the clipboard.');
  }
  if (typeof ClipboardItem === 'undefined') {
    throw new Error('ClipboardItem is unavailable in this browser.');
  }
  const response = await fetch('/social-cue-logo.png');
  if (!response.ok) {
    throw new Error('Could not load the logo image.');
  }
  const blob = await response.blob();
  await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
}

function labelPayment(p: PaymentMethod): string {
  return p === 'cash' ? 'Cash' : p === 'card' ? 'Card' : 'Online';
}
