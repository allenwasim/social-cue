import clsx from 'clsx';
import { eventDateParts, eventDates, eventTimes, type HomeEvents } from '@/lib/events';
import type { SiteEvent } from '@/lib/schemas';
import { VENUE_CONTACT_DISPLAY, VENUE_CONTACT_TEL } from '@/lib/venue';
import { CardCarousel } from './CardCarousel';
import { Section, SectionHeading } from './Section';
import cta from './cta.module.css';
import styles from './EventsSection.module.css';

/** How many events of each kind the home page lists at once. */
export const MAX_HOME_EVENTS = 6;

/* Upcoming stubs cycle through the stamps that carry paper lettering. */
const TONES = ['teal', 'rust', 'olive', 'crimson'] as const;
type Tone = (typeof TONES)[number] | 'charcoal';

/**
 * What's on at the lounge, and what it has hosted lately. Games are stamps
 * on this site; events are tickets: a coloured stub with the date, a tear
 * line, and the details on the paper side. They swipe sideways in a row.
 * Events come from the panel's Website section; with none at all the home
 * page simply goes without this section.
 */
export function EventsSection({ upcoming, past }: HomeEvents) {
  if (upcoming.length === 0 && past.length === 0) return null;
  const recent = past.slice(0, MAX_HOME_EVENTS);
  return (
    <Section id="events" tone="tint" accent="teal">
      <SectionHeading sectionId="events">
        {upcoming.length > 0 ? (
          <>
            What&rsquo;s <em>on</em>
          </>
        ) : (
          <>
            Lately at the <em>lounge</em>
          </>
        )}
      </SectionHeading>

      {upcoming.length > 0 ? (
        <CardCarousel label="Upcoming events" className={styles.carousel}>
          {upcoming.slice(0, MAX_HOME_EVENTS).map((event, i) => (
            <EventTicket key={event.id} event={event} tone={TONES[i % TONES.length]!} />
          ))}
        </CardCarousel>
      ) : null}

      {upcoming.length > 0 && recent.length > 0 ? (
        <h3 className={styles.pastHeading}>Lately at the lounge</h3>
      ) : null}
      {recent.length > 0 ? (
        <CardCarousel label="Past events" className={styles.carousel}>
          {recent.map((event) => (
            <EventTicket key={event.id} event={event} tone="charcoal" past />
          ))}
        </CardCarousel>
      ) : null}
    </Section>
  );
}

interface EventTicketProps {
  event: SiteEvent;
  tone: Tone;
  /** Over: the stub carries the year, and there is nothing to book. */
  past?: boolean;
}

function EventTicket({ event, tone, past = false }: EventTicketProps) {
  const date = eventDateParts(event.date);
  const when = [eventDates(event, { withYear: past }), past ? '' : eventTimes(event)]
    .filter(Boolean)
    .join(' · ');
  const action = event.link
    ? { href: event.link, label: past ? 'See more' : 'Details & sign-up', external: true }
    : past
      ? null
      : { href: VENUE_CONTACT_TEL, label: `Call ${VENUE_CONTACT_DISPLAY}`, external: false };

  return (
    <article
      className={clsx(styles.cell, styles[`tone-${tone}`], past && styles.past)}
      aria-labelledby={`event-${event.id}`}
    >
      <div className={styles.ticket}>
        <div className={styles.stub} aria-hidden="true">
          <span className={styles.stubWeekday}>{date.weekday}</span>
          <span className={styles.stubDay}>{date.day}</span>
          <span className={styles.stubMonth}>{date.month}</span>
          <span className={styles.stubNote}>{past ? event.date.slice(0, 4) : 'Admit one'}</span>
        </div>
        <div className={styles.main}>
          {event.image ? (
            <img
              className={styles.picture}
              src={event.image}
              alt=""
              loading="lazy"
              decoding="async"
            />
          ) : null}
          <p className={styles.when}>{when}</p>
          <h3 id={`event-${event.id}`} className={styles.title}>
            {event.title}
          </h3>
          {event.entry && !past ? <p className={styles.entry}>{event.entry}</p> : null}
          {event.description ? <p className={styles.copy}>{event.description}</p> : null}
          {action ? (
            <a
              className={clsx(cta.button, cta.marigold, styles.action)}
              href={action.href}
              {...(action.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
            >
              {action.label}
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
