import { formatClock, VENUE_ADDRESS, VENUE_CONTACT_TEL, VENUE_HOURS, venueHoursFor } from './venue';

test('formats 24-hour times the way the venue writes them', () => {
  expect(formatClock('17:00')).toBe('5:00 pm');
  expect(formatClock('14:00')).toBe('2:00 pm');
  expect(formatClock('01:00')).toBe('1:00 am');
  expect(formatClock('00:30')).toBe('12:30 am');
  expect(formatClock('12:05')).toBe('12:05 pm');
});

test('rejects anything that is not HH:MM', () => {
  expect(() => formatClock('5pm')).toThrow(/HH:MM/);
});

test('the public hours table reads as before', () => {
  expect(VENUE_HOURS).toEqual([
    { days: 'Sunday', open: '2:00 pm', close: '1:00 am' },
    { days: 'Monday – Saturday', open: '5:00 pm', close: '1:00 am' },
  ]);
});

test('picks Sunday hours on Sundays and weekday hours otherwise', () => {
  expect(venueHoursFor(new Date(2026, 10, 22)).open).toBe('2:00 pm');
  expect(venueHoursFor(new Date(2026, 10, 23)).open).toBe('5:00 pm');
});

test('display address and tel link are derived from the structured details', () => {
  expect(VENUE_ADDRESS).toBe('Bavootty Haji Rd, Kuttichira, Kozhikode, Kerala');
  expect(VENUE_CONTACT_TEL).toBe('tel:+918891212177');
});
