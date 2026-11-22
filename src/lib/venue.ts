/** Public-facing venue details: the website, its structured data and the status board all read these. */

export const VENUE_NAME = 'The Social Cue';

/** E.164 form, used for tel: links and structured data. */
export const VENUE_PHONE_E164 = '+918891212177';

/** tel: href with the country code prefixed for the venue number. */
export const VENUE_CONTACT_TEL = `tel:${VENUE_PHONE_E164}`;

/** Display form, grouped for readability. */
export const VENUE_CONTACT_DISPLAY = '88912 12177';

export const VENUE_INSTAGRAM_HANDLE = 'thesocialcue_clt';
export const VENUE_INSTAGRAM_URL = 'https://www.instagram.com/thesocialcue_clt/';

/** Postal address split the way schema.org's PostalAddress wants it. */
export const VENUE_POSTAL_ADDRESS = {
  streetAddress: 'Bavootty Haji Rd, Kuttichira',
  addressLocality: 'Kozhikode',
  addressRegion: 'Kerala',
  addressCountry: 'IN',
} as const;

export const VENUE_ADDRESS = [
  VENUE_POSTAL_ADDRESS.streetAddress,
  VENUE_POSTAL_ADDRESS.addressLocality,
  VENUE_POSTAL_ADDRESS.addressRegion,
].join(', ');

export const VENUE_MAPS_URL = 'https://maps.app.goo.gl/JV1qgTu1iXznmmpa7';

export type Weekday =
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday'
  | 'Saturday';

/** One opening-hours rule. Times are 24-hour "HH:MM"; a close earlier than the open runs past midnight. */
export interface VenueSchedule {
  label: string;
  days: readonly Weekday[];
  opens: string;
  closes: string;
}

const SUNDAY: VenueSchedule = {
  label: 'Sunday',
  days: ['Sunday'],
  opens: '14:00',
  closes: '01:00',
};

const MONDAY_TO_SATURDAY: VenueSchedule = {
  label: 'Monday – Saturday',
  days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
  opens: '17:00',
  closes: '01:00',
};

export const VENUE_SCHEDULE: readonly VenueSchedule[] = [SUNDAY, MONDAY_TO_SATURDAY];

/** "17:00" → "5:00 pm". */
export function formatClock(time: string): string {
  const match = /^(\d{2}):(\d{2})$/.exec(time);
  if (!match) throw new Error(`Expected HH:MM, got "${time}"`);
  const hours = Number(match[1]);
  const minutes = match[2] ?? '00';
  const suffix = hours < 12 ? 'am' : 'pm';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${minutes} ${suffix}`;
}

/** One row of the public opening-hours table. */
export interface VenueHours {
  days: string;
  open: string;
  close: string;
}

function toHours(schedule: VenueSchedule): VenueHours {
  return {
    days: schedule.label,
    open: formatClock(schedule.opens),
    close: formatClock(schedule.closes),
  };
}

export const VENUE_HOURS: readonly VenueHours[] = VENUE_SCHEDULE.map(toHours);

/** Opening hours that apply to the given date's weekday. */
export function venueHoursFor(date: Date): VenueHours {
  return toHours(date.getDay() === 0 ? SUNDAY : MONDAY_TO_SATURDAY);
}
