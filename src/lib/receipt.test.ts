import { normalizeWhatsAppNumber, whatsAppUrl } from './receipt';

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
