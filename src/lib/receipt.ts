import { format } from 'date-fns';
import { fmtCurrency, fmtDuration } from './billing';
import type { Session } from './schemas';
import { requireStation } from './stations';

interface ReceiptInput {
  session: Session;
  finalBill: number;
  payment: 'cash' | 'card' | 'online';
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
  const lines = [
    `*The Social Cue* — receipt`,
    `Hi ${session.guestName.split(' ')[0] ?? session.guestName},`,
    ``,
    `${station.label}`,
    `${start} → ${end}  (${fmtDuration(session.totalSec)})`,
    `Time: ${fmtCurrency(session.sessionBill)}`,
  ];
  if (session.extras > 0) {
    lines.push(`Extras: ${fmtCurrency(session.extras)}`);
    for (const item of session.extrasItems) {
      lines.push(`  • ${item.name} — ${fmtCurrency(item.amount)}`);
    }
  }
  if (session.minApplied) {
    lines.push(`(Minimum charge applied.)`);
  }
  lines.push(`*Total: ${fmtCurrency(finalBill)}*  (${labelPayment(payment)})`);
  lines.push(``);
  lines.push(`Thanks for visiting!`);
  return lines.join('\n');
}

/**
 * The lounge is in Calicut, IN. Guests routinely save numbers as 10-digit
 * local format (e.g. 9809600999), but wa.me requires the country code or it
 * silently fails on some phones. We assume India unless the number already
 * carries a country code.
 */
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

function labelPayment(p: 'cash' | 'card' | 'online'): string {
  return p === 'cash' ? 'Cash' : p === 'card' ? 'Card' : 'Online';
}
