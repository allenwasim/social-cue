import type { Guest } from './schemas';
import { normalizeWhatsAppNumber } from './receipt';

/** Builds a VCARD 3.0 string for one guest. */
export function buildVCard(guest: Guest): string {
  const digits = normalizeWhatsAppNumber(guest.phone);
  const tel = digits ? `+${digits}` : guest.phone;
  const parts = guest.name.trim().split(/\s+/);
  const first = parts[0] ?? '';
  const last = parts.slice(1).join(' ');

  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${escape(guest.name)}`,
    `N:${escape(last)};${escape(first)};;;`,
    `TEL;TYPE=CELL:${tel}`,
  ];
  if (guest.email) lines.push(`EMAIL:${escape(guest.email)}`);
  lines.push('NOTE:The Social Cue guest');
  lines.push('END:VCARD');
  return lines.join('\r\n');
}

/**
 * One .vcf with every guest concatenated. iOS and Android handle multi-card
 * vCards as a batch import — staff can save the whole roster in one go.
 */
export function downloadAllVCards(guests: Guest[]): void {
  if (typeof document === 'undefined' || guests.length === 0) return;
  const body = guests.map(buildVCard).join('\r\n');
  const blob = new Blob([body], { type: 'text/vcard;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `social-cue-guests-${new Date().toISOString().slice(0, 10)}.vcf`;
  link.rel = 'noopener';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 1000);
  }
}

/** Opens the OS dialer for a single number. Staff long-press the number in the
 *  dialer to "Add to contacts" — the most reliable single-contact path on
 *  iOS where the Web Contacts API can't write directly. */
export function dialNumber(phone: string | undefined): void {
  if (typeof document === 'undefined' || !phone) return;
  const digits = normalizeWhatsAppNumber(phone);
  const tel = digits ? `+${digits}` : phone;
  const link = document.createElement('a');
  link.href = `tel:${tel}`;
  link.rel = 'noopener';
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    document.body.removeChild(link);
  }
}

function escape(value: string): string {
  return value.replace(/[\\;,]/g, (m) => `\\${m}`).replace(/\r?\n/g, '\\n');
}
