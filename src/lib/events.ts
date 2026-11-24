import { formatClock } from './venue';
import type { SiteEvent } from './schemas';

/** What the staff event form collects. Blank strings mean "not set". */
export interface EventInput {
  title: string;
  /** `yyyy-MM-dd`, the first day. */
  date: string;
  /** `yyyy-MM-dd` last day of an event over several days, or blank. */
  endDate: string;
  /** `HH:mm`, or blank. */
  startTime: string;
  endTime: string;
  description: string;
  entry: string;
  link: string;
  /** Downscaled poster or photo, as a data URL. */
  image: string | undefined;
  published: boolean;
}

/** The stored fields of an event (no id or timestamp); unset optionals are absent. */
export type EventFields = Omit<SiteEvent, 'id' | 'createdAt'>;

/** Optional fields an event may carry; saving an edit clears the ones left out. */
export const OPTIONAL_EVENT_FIELDS = [
  'endDate',
  'startTime',
  'endTime',
  'entry',
  'link',
  'image',
] as const satisfies readonly (keyof EventFields)[];

export const EVENT_LIMITS = { title: 80, description: 600, entry: 40, link: 500 } as const;

/**
 * A link as staff paste it, made safe to publish: a bare address gets
 * https://, http is upgraded (the site is served over https), and anything
 * that isn't a web address is refused.
 */
export function normaliseEventLink(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return '';
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
  const upgraded = withScheme.replace(/^http:\/\//i, 'https://');
  if (!/^https:\/\/[^\s/]+\.[^\s]+$/i.test(upgraded)) return null;
  return upgraded;
}

/** Why the input can't be saved, or null when it can. */
export function eventInputError(input: EventInput): string | null {
  if (!input.title.trim()) return 'Give the event a title.';
  if (input.title.trim().length > EVENT_LIMITS.title) return 'Keep the title under 80 characters.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) return 'Choose the date.';
  if (input.endDate && !/^\d{4}-\d{2}-\d{2}$/.test(input.endDate)) {
    return 'Choose the last day, or leave it blank.';
  }
  if (input.endDate && input.endDate < input.date) {
    return 'The last day can’t be before the first.';
  }
  if (input.endTime && !input.startTime) return 'Add a start time before an end time.';
  if (input.description.trim().length > EVENT_LIMITS.description) {
    return 'Keep the description under 600 characters.';
  }
  if (input.entry.trim().length > EVENT_LIMITS.entry)
    return 'Keep the entry fee under 40 characters.';
  const link = normaliseEventLink(input.link);
  if (link === null || link.length > EVENT_LIMITS.link) {
    return 'The link must be a web address, like instagram.com/thesocialcue_clt.';
  }
  return null;
}

/** The fields to store for valid input: text trimmed, blanks left out. */
export function eventFields(input: EventInput): EventFields {
  const link = normaliseEventLink(input.link);
  const entry = input.entry.trim();
  return {
    title: input.title.trim(),
    date: input.date,
    ...(input.endDate && input.endDate !== input.date ? { endDate: input.endDate } : {}),
    ...(input.startTime ? { startTime: input.startTime } : {}),
    ...(input.startTime && input.endTime ? { endTime: input.endTime } : {}),
    description: input.description.trim(),
    ...(entry ? { entry } : {}),
    ...(link ? { link } : {}),
    ...(input.image ? { image: input.image } : {}),
    published: input.published,
  };
}

/** Form input that reproduces a stored event, for editing it. */
export function eventInputOf(event: SiteEvent): EventInput {
  return {
    title: event.title,
    date: event.date,
    endDate: event.endDate ?? '',
    startTime: event.startTime ?? '',
    endTime: event.endTime ?? '',
    description: event.description,
    entry: event.entry ?? '',
    link: event.link ?? '',
    image: event.image,
    published: event.published,
  };
}

/** Soonest first; an event with no time sorts after the timed ones that day. */
export function byWhen(a: SiteEvent, b: SiteEvent): number {
  return (
    a.date.localeCompare(b.date) ||
    (a.startTime ?? '24:00').localeCompare(b.startTime ?? '24:00') ||
    a.title.localeCompare(b.title)
  );
}

/** The last business day an event runs. */
export function lastDay(event: Pick<SiteEvent, 'date' | 'endDate'>): string {
  return event.endDate ?? event.date;
}

/** Latest finished first. */
function byMostRecent(a: SiteEvent, b: SiteEvent): number {
  return lastDay(b).localeCompare(lastDay(a)) || byWhen(b, a);
}

/**
 * Coming up or still running (soonest first) and over (latest first), given
 * the business date, so a night's event counts as current until closing.
 */
export function splitEvents(events: SiteEvent[], today: string) {
  return {
    upcoming: events.filter((e) => lastDay(e) >= today).sort(byWhen),
    past: events.filter((e) => lastDay(e) < today).sort(byMostRecent),
  };
}

/** The website's events: coming up (soonest first) and over (latest first). */
export interface HomeEvents {
  upcoming: SiteEvent[];
  past: SiteEvent[];
}

export const NO_EVENTS: HomeEvents = { upcoming: [], past: [] };

/** What the website lists: the published part of {@link splitEvents}. */
export function websiteEvents(events: SiteEvent[], today: string): HomeEvents {
  return splitEvents(
    events.filter((e) => e.published),
    today,
  );
}

/** "7:00 pm – 11:00 pm", "From 7:00 pm", or '' when no time is set. */
export function eventTimes(event: Pick<SiteEvent, 'startTime' | 'endTime'>): string {
  if (!event.startTime) return '';
  const start = formatClock(event.startTime);
  return event.endTime ? `${start} – ${formatClock(event.endTime)}` : `From ${start}`;
}

/**
 * When an event happened or happens, as words: "Sat 28 Nov", "14 Jun – 13 Jul",
 * or with the year ("14 Jun – 13 Jul 2026") for events already over.
 */
export function eventDates(
  event: Pick<SiteEvent, 'date' | 'endDate'>,
  { withYear = false }: { withYear?: boolean } = {},
): string {
  const start = eventDateParts(event.date);
  const startYear = event.date.slice(0, 4);
  if (!event.endDate) {
    return `${start.weekday} ${start.day} ${start.month}${withYear ? ` ${startYear}` : ''}`;
  }
  const end = eventDateParts(event.endDate);
  const endYear = event.endDate.slice(0, 4);
  const crossesYear = startYear !== endYear;
  return `${start.day} ${start.month}${crossesYear ? ` ${startYear}` : ''} – ${end.day} ${end.month}${
    withYear || crossesYear ? ` ${endYear}` : ''
  }`;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * The pieces of an event's date stamp. Computed from the calendar date alone,
 * so it reads the same in every time zone.
 */
export function eventDateParts(date: string): { weekday: string; day: string; month: string } {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return { weekday: WEEKDAYS[weekday]!, day: String(day), month: MONTHS[month - 1]! };
}
