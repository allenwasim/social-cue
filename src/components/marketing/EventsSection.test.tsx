import { render, screen, within } from '@testing-library/react';
import { Timestamp } from 'firebase/firestore';
import { EventsSection, MAX_HOME_EVENTS } from './EventsSection';
import type { SiteEvent } from '@/lib/schemas';

const event = (id: string, overrides: Partial<SiteEvent> = {}): SiteEvent => ({
  id,
  title: `Event ${id}`,
  date: '2026-11-29',
  description: '',
  published: true,
  createdAt: Timestamp.fromMillis(0),
  ...overrides,
});

test('with no events at all, the home page goes without the section', () => {
  const { container } = render(<EventsSection upcoming={[]} past={[]} />);
  expect(container).toBeEmptyDOMElement();
});

test('each upcoming event shows its date, time, entry and a way to sign up', () => {
  render(
    <EventsSection
      upcoming={[
        event('catan', {
          title: 'Catan tournament',
          startTime: '19:00',
          endTime: '23:00',
          entry: '₹200 per team',
          link: 'https://instagram.com/thesocialcue_clt',
        }),
      ]}
      past={[]}
    />,
  );
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/What.s on/);
  const card = within(screen.getByRole('article', { name: 'Catan tournament' }));
  expect(card.getByText('Sun 29 Nov · 7:00 pm – 11:00 pm')).toBeInTheDocument();
  expect(card.getByText('₹200 per team')).toBeInTheDocument();
  const link = card.getByRole('link', { name: /Details & sign-up/ });
  expect(link).toHaveAttribute('href', 'https://instagram.com/thesocialcue_clt');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
});

test('an upcoming event without a link offers the lounge phone number instead', () => {
  render(<EventsSection upcoming={[event('quiz')]} past={[]} />);
  expect(screen.getByRole('link', { name: /^Call / })).toHaveAttribute(
    'href',
    expect.stringMatching(/^tel:/) as string,
  );
});

test('past events follow under their own heading, dated with the year and never bookable', () => {
  render(
    <EventsSection
      upcoming={[event('quiz')]}
      past={[
        event('world-cup', {
          title: 'FIFA World Cup screenings',
          date: '2026-06-11',
          endDate: '2026-07-19',
        }),
      ]}
    />,
  );
  expect(screen.getByRole('heading', { name: 'Lately at the lounge' })).toBeInTheDocument();
  const card = within(screen.getByRole('article', { name: 'FIFA World Cup screenings' }));
  expect(card.getByText('11 Jun – 19 Jul 2026')).toBeInTheDocument();
  expect(card.queryByRole('link')).not.toBeInTheDocument();
});

test('with only past events, the section opens on them', () => {
  render(<EventsSection upcoming={[]} past={[event('screening', { link: 'https://x.com/a' })]} />);
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(/Lately at the lounge/);
  expect(screen.getByRole('link', { name: /See more/ })).toHaveAttribute('href', 'https://x.com/a');
});

test('the section lists at most a handful of events of each kind', () => {
  const many = (prefix: string) =>
    Array.from({ length: MAX_HOME_EVENTS + 3 }, (_, i) => event(`${prefix}${i}`));
  render(<EventsSection upcoming={many('u')} past={many('p')} />);
  expect(screen.getAllByRole('article')).toHaveLength(MAX_HOME_EVENTS * 2);
});

test('each ticket’s stub carries the date: admit one while it’s coming, the year once it’s over', () => {
  render(
    <EventsSection upcoming={[event('quiz')]} past={[event('old', { date: '2025-08-02' })]} />,
  );
  const coming = within(screen.getByRole('article', { name: 'Event quiz' }));
  expect(coming.getByText('29')).toBeInTheDocument();
  expect(coming.getByText('Admit one')).toBeInTheDocument();
  expect(coming.queryByRole('img')).not.toBeInTheDocument();
  const over = within(screen.getByRole('article', { name: 'Event old' }));
  expect(over.getByText('2025')).toBeInTheDocument();
});

test('events swipe sideways as a carousel rather than stacking', () => {
  render(<EventsSection upcoming={[event('a'), event('b')]} past={[event('c')]} />);
  expect(screen.getByRole('region', { name: 'Upcoming events' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'Past events' })).toBeInTheDocument();
});
