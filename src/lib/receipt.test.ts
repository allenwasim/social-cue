import {
  buildShortMessage,
  buildWhatsAppReceipt,
  normalizeWhatsAppNumber,
  whatsAppUrl,
} from './receipt';
import type { ReceiptSession } from './receipt';

function fakeSession(overrides: Partial<ReceiptSession>): ReceiptSession {
  return {
    stationId: 'pool-1',
    guestName: 'Asha Menon',
    startTime: { toDate: () => new Date('2026-06-16T18:00:00') } as ReceiptSession['startTime'],
    totalSec: 5400,
    sessionBill: 300,
    extras: 0,
    extrasItems: [],
    minApplied: false,
    ...overrides,
  };
}

test('receipt lists every table played when the guest moved, totalling the games', () => {
  const text = buildWhatsAppReceipt({
    session: fakeSession({
      stationId: 'board-2',
      sessionBill: 300,
      legs: [
        { stationId: 'pool-1', stationType: 'pool', durationSec: 3600, amount: 180 },
        { stationId: 'board-2', stationType: 'board', durationSec: 1800, amount: 120 },
      ],
    }),
    finalBill: 300,
    payment: 'cash',
    endTime: new Date('2026-06-16T19:30:00'),
  });
  expect(text).toContain('Tables this session');
  expect(text).toContain('Pool 1');
  expect(text).toContain('Board 2');
  expect(text).toContain('Tables subtotal');
  expect(text).toContain('*TOTAL  ₹300*');
});

test('single-table receipt keeps the simple station line', () => {
  const text = buildWhatsAppReceipt({
    session: fakeSession({}),
    finalBill: 300,
    payment: 'cash',
    endTime: new Date('2026-06-16T19:30:00'),
  });
  expect(text).not.toContain('Tables this session');
  expect(text).toContain('📍 *Pool 1*');
});

test('mixed payment adds a cash/online split line to the receipt body', () => {
  const text = buildWhatsAppReceipt({
    session: fakeSession({}),
    finalBill: 300,
    payment: 'mixed',
    cashAmount: 200,
    onlineAmount: 100,
    endTime: new Date('2026-06-16T19:30:00'),
  });
  expect(text).toContain('*TOTAL  ₹300*  (Mixed)');
  expect(text).toContain('Cash ₹200 · Online ₹100');
});

test('short message greets by first name and stays brief', () => {
  const msg = buildShortMessage(fakeSession({ guestName: 'Asha Menon' }));
  expect(msg).toContain('Hi Asha');
  expect(msg).not.toContain('TOTAL');
});

test('10-digit Indian mobile gets 91 prefixed', () => {
  expect(normalizeWhatsAppNumber('9809600999')).toBe('919809600999');
  expect(normalizeWhatsAppNumber('6234567890')).toBe('916234567890');
});

test('leading 0 on an 11-digit number is stripped before country code', () => {
  expect(normalizeWhatsAppNumber('09809600999')).toBe('919809600999');
});

test('number already in international form is left alone', () => {
  expect(normalizeWhatsAppNumber('+91 98096 00999')).toBe('919809600999');
  expect(normalizeWhatsAppNumber('919809600999')).toBe('919809600999');
});

test('non-Indian-mobile numbers are not auto-prefixed', () => {
  // 10 digits starting with 1-5 → ambiguous, leave as the cleaned digits
  expect(normalizeWhatsAppNumber('1234567890')).toBe('1234567890');
  // 11+ digits not matching 0+10 → leave as-is
  expect(normalizeWhatsAppNumber('12025550123')).toBe('12025550123');
});

test('empty or undefined returns empty string', () => {
  expect(normalizeWhatsAppNumber(undefined)).toBe('');
  expect(normalizeWhatsAppNumber('')).toBe('');
  expect(normalizeWhatsAppNumber('   ')).toBe('');
});

test('whatsAppUrl builds the expected wa.me link', () => {
  const url = whatsAppUrl('9809600999', 'hi');
  expect(url).toBe('https://wa.me/919809600999?text=hi');
});

test('whatsAppUrl encodes the message text', () => {
  const url = whatsAppUrl('9809600999', 'hi & bye');
  expect(url).toContain('text=hi%20%26%20bye');
});
