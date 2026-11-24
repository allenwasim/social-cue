import { describe, expect, test } from 'vitest';
import { Timestamp } from 'firebase/firestore';
import {
  eventDateParts,
  eventDates,
  eventFields,
  eventInputError,
  eventInputOf,
  eventTimes,
  normaliseEventLink,
  splitEvents,
  websiteEvents,
  type EventInput,
} from './events';
import { siteEventSchema, type SiteEvent } from './schemas';

const event = (overrides: Partial<SiteEvent> & Pick<SiteEvent, 'id' | 'date'>): SiteEvent => ({
  title: overrides.id,
  description: '',
  published: true,
  createdAt: Timestamp.fromMillis(0),
  ...overrides,
});

const input: EventInput = {
  title: ' Catan night ',
  date: '2026-11-29',
  endDate: '',
  startTime: '19:00',
  endTime: '23:00',
  description: ' Bring a friend. ',
  entry: ' ₹200 per team ',
  link: 'instagram.com/thesocialcue_clt',
  image: undefined,
  published: true,
};

describe('what the website lists', () => {
  const events = [
    event({ id: 'later', date: '2026-12-05' }),
    event({ id: 'tonight-late', date: '2026-11-24', startTime: '21:00' }),
    event({ id: 'tonight-untimed', date: '2026-11-24' }),
    event({ id: 'tonight-early', date: '2026-11-24', startTime: '18:00' }),
    event({ id: 'past', date: '2026-11-23' }),
    event({ id: 'draft', date: '2026-11-30', published: false }),
  ];

  test('published events from today on, soonest first, untimed last in their day', () => {
    expect(websiteEvents(events, '2026-11-24').upcoming.map((e) => e.id)).toEqual([
      'tonight-early',
      'tonight-late',
      'tonight-untimed',
      'later',
    ]);
  });

  test('past published events are listed too, the most recent first', () => {
    const { past } = websiteEvents(
      [...events, event({ id: 'older', date: '2026-10-01' })],
      '2026-11-24',
    );
    expect(past.map((e) => e.id)).toEqual(['past', 'older']);
  });

  test('an event over several days is current until its last day, then past by that day', () => {
    const worldCup = event({ id: 'world-cup', date: '2026-06-11', endDate: '2026-07-19' });
    const final = event({ id: 'final', date: '2026-07-01' });
    expect(websiteEvents([worldCup], '2026-07-19').upcoming).toEqual([worldCup]);
    expect(websiteEvents([worldCup, final], '2026-07-20').past.map((e) => e.id)).toEqual([
      'world-cup',
      'final',
    ]);
  });

  test('staff see drafts too, upcoming and past', () => {
    const draftPast = event({ id: 'old-draft', date: '2026-01-01', published: false });
    const { upcoming, past } = splitEvents([...events, draftPast], '2026-11-24');
    expect(upcoming.map((e) => e.id)).toContain('draft');
    expect(past.map((e) => e.id)).toContain('old-draft');
    expect(websiteEvents([...events, draftPast], '2026-11-24').past.map((e) => e.id)).toEqual([
      'past',
    ]);
  });
});

describe('dates and times', () => {
  test('times read like the opening hours', () => {
    expect(eventTimes({ startTime: '19:00', endTime: '23:30' })).toBe('7:00 pm – 11:30 pm');
    expect(eventTimes({ startTime: '19:00' })).toBe('From 7:00 pm');
    expect(eventTimes({})).toBe('');
  });

  test('dates read as a day, or a range, with the year for events already over', () => {
    expect(eventDates({ date: '2026-11-28' })).toBe('Sat 28 Nov');
    expect(eventDates({ date: '2026-11-28' }, { withYear: true })).toBe('Sat 28 Nov 2026');
    expect(eventDates({ date: '2026-06-11', endDate: '2026-07-19' })).toBe('11 Jun – 19 Jul');
    expect(eventDates({ date: '2026-06-11', endDate: '2026-07-19' }, { withYear: true })).toBe(
      '11 Jun – 19 Jul 2026',
    );
    expect(eventDates({ date: '2026-12-28', endDate: '2027-01-02' })).toBe(
      '28 Dec 2026 – 2 Jan 2027',
    );
  });

  test('the date stamp comes from the calendar date alone', () => {
    expect(eventDateParts('2026-11-29')).toEqual({ weekday: 'Sun', day: '29', month: 'Nov' });
    expect(eventDateParts('2027-01-01')).toEqual({ weekday: 'Fri', day: '1', month: 'Jan' });
  });
});

describe('the staff form', () => {
  test('links are made https, and anything else is refused', () => {
    expect(normaliseEventLink('instagram.com/x')).toBe('https://instagram.com/x');
    expect(normaliseEventLink('http://example.com/a')).toBe('https://example.com/a');
    expect(normaliseEventLink('  ')).toBe('');
    expect(normaliseEventLink('javascript:alert(1)')).toBeNull();
    expect(normaliseEventLink('not a link')).toBeNull();
  });

  test('saved fields are trimmed and blanks are left out', () => {
    expect(eventFields(input)).toEqual({
      title: 'Catan night',
      date: '2026-11-29',
      startTime: '19:00',
      endTime: '23:00',
      description: 'Bring a friend.',
      entry: '₹200 per team',
      link: 'https://instagram.com/thesocialcue_clt',
      published: true,
    });
    expect(eventFields({ ...input, endDate: '2026-12-01' }).endDate).toBe('2026-12-01');
    expect(eventFields({ ...input, endDate: input.date })).not.toHaveProperty('endDate');
    const bare = eventFields({ ...input, startTime: '', endTime: '', entry: '', link: '' });
    expect(Object.keys(bare).sort()).toEqual(['date', 'description', 'published', 'title']);
  });

  test('what is saved is a valid event, and editing starts from every field', () => {
    const fields = eventFields({
      ...input,
      endDate: '2026-12-01',
      image: 'data:image/jpeg;base64,AAAA',
    });
    const stored = siteEventSchema.parse({ ...fields, id: 'e1', createdAt: Timestamp.now() });
    expect(eventFields(eventInputOf(stored))).toEqual(fields);
  });

  test('mistakes come back as one plain sentence', () => {
    expect(eventInputError(input)).toBeNull();
    expect(eventInputError({ ...input, title: ' ' })).toMatch(/title/);
    expect(eventInputError({ ...input, date: '' })).toMatch(/date/);
    expect(eventInputError({ ...input, startTime: '' })).toMatch(/start time/);
    expect(eventInputError({ ...input, endDate: '2026-11-01' })).toMatch(/last day/);
    expect(eventInputError({ ...input, link: 'javascript:alert(1)' })).toMatch(/web address/);
    expect(eventInputError({ ...input, entry: 'x'.repeat(41) })).toMatch(/entry/);
  });
});
