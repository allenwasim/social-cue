/** Public-facing venue contact details shown on the status page. */
export const VENUE_CONTACT_PHONE = '8891212177';

/** tel: href with the country code prefixed for the venue number. */
export const VENUE_CONTACT_TEL = 'tel:+918891212177';

/** Display form, grouped for readability. */
export const VENUE_CONTACT_DISPLAY = '88912 12177';

export const VENUE_INSTAGRAM_HANDLE = 'thesocialcue_clt';
export const VENUE_INSTAGRAM_URL = 'https://www.instagram.com/thesocialcue_clt/';

export const VENUE_ADDRESS = 'Bavootty Haji Rd, Kuttichira, Kozhikode, Kerala';
export const VENUE_MAPS_URL = 'https://maps.app.goo.gl/JV1qgTu1iXznmmpa7';

/** One row of the public opening-hours table. */
export interface VenueHours {
  days: string;
  open: string;
  close: string;
}

const SUNDAY_HOURS: VenueHours = { days: 'Sunday', open: '2:00 pm', close: '1:00 am' };
const WEEKDAY_HOURS: VenueHours = { days: 'Monday – Saturday', open: '5:00 pm', close: '1:00 am' };

export const VENUE_HOURS: readonly VenueHours[] = [SUNDAY_HOURS, WEEKDAY_HOURS];

/** Opening hours that apply to the given date's weekday. */
export function venueHoursFor(date: Date): VenueHours {
  return date.getDay() === 0 ? SUNDAY_HOURS : WEEKDAY_HOURS;
}
