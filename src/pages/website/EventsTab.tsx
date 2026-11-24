import { useMemo, useState } from 'react';
import clsx from 'clsx';
import { BottomSheet, Button, ConfirmDialog, StampCard, StampPill } from '@/components/ui';
import { EventForm } from '@/components/modals/EventForm';
import { useSiteEvents } from '@/hooks/useSiteEvents';
import { businessDate } from '@/lib/businessDay';
import { deleteEvent, setEventPublished } from '@/lib/eventActions';
import { eventDateParts, eventDates, eventTimes, splitEvents } from '@/lib/events';
import type { SiteEvent } from '@/lib/schemas';
import styles from './EventsTab.module.css';

/** Admin: the events listed on the website's home page. */
export function EventsTab() {
  const { events, loading, error } = useSiteEvents('all');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<SiteEvent | null>(null);
  const [pendingDelete, setPendingDelete] = useState<SiteEvent | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const today = businessDate(new Date());
  const { upcoming, past } = useMemo(() => splitEvents(events, today), [events, today]);

  async function togglePublished(event: SiteEvent) {
    setActionError(null);
    try {
      await setEventPublished(event.id, !event.published);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not update the event.');
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteEvent(pendingDelete.id);
      setPendingDelete(null);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Could not delete the event.');
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const renderList = (list: SiteEvent[], isPast: boolean) => (
    <ul className={styles.list}>
      {list.map((event) => (
        <li key={event.id}>
          <EventRow
            event={event}
            isPast={isPast}
            onEdit={() => setEditing(event)}
            onTogglePublished={() => void togglePublished(event)}
            onDelete={() => setPendingDelete(event)}
          />
        </li>
      ))}
    </ul>
  );

  return (
    <section className={styles.tab} aria-labelledby="events-tab-title">
      <header className={styles.header}>
        <div>
          <h2 id="events-tab-title" className={styles.heading}>
            Events
          </h2>
          <p className={styles.lede}>
            Tournaments, game nights and screenings. Upcoming ones show on the home page under
            &ldquo;What&rsquo;s on&rdquo;, past ones under &ldquo;Lately at the lounge&rdquo;. Hide
            any you don&rsquo;t want on the site.
          </p>
        </div>
        <Button onClick={() => setAdding(true)}>Add event</Button>
      </header>

      {error ? (
        <p className={styles.error} role="alert">
          Could not load events: {error}
        </p>
      ) : null}
      {actionError ? (
        <p className={styles.error} role="alert">
          {actionError}
        </p>
      ) : null}

      {loading ? (
        <p className={styles.empty}>Loading…</p>
      ) : (
        <>
          <h3 className={styles.listHeading}>Coming up</h3>
          {upcoming.length === 0 ? (
            <p className={styles.empty}>Nothing coming up. Add an event and it appears here.</p>
          ) : (
            renderList(upcoming, false)
          )}
          <h3 className={styles.listHeading}>Past events</h3>
          {past.length === 0 ? (
            <p className={styles.empty}>
              None yet. Add an event that already happened, with its date and a photo, to show it
              off.
            </p>
          ) : (
            renderList(past, true)
          )}
        </>
      )}

      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Add event">
        <EventForm onDone={() => setAdding(false)} />
      </BottomSheet>
      <BottomSheet open={editing != null} onClose={() => setEditing(null)} title="Edit event">
        {editing ? (
          <EventForm key={editing.id} event={editing} onDone={() => setEditing(null)} />
        ) : null}
      </BottomSheet>

      <ConfirmDialog
        open={pendingDelete != null}
        title="Delete this event?"
        body={
          pendingDelete ? (
            <>
              <strong>{pendingDelete.title}</strong> comes off the website for good. To take it down
              for now, hide it instead.
            </>
          ) : null
        }
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}

function EventRow({
  event,
  isPast,
  onEdit,
  onTogglePublished,
  onDelete,
}: {
  event: SiteEvent;
  isPast: boolean;
  onEdit: () => void;
  onTogglePublished: () => void;
  onDelete: () => void;
}) {
  const date = eventDateParts(event.date);
  const times = eventTimes(event);
  return (
    <StampCard accent="paper" padded={false}>
      <div className={clsx(styles.row, isPast && styles.pastRow)}>
        <div className={styles.date} aria-hidden="true">
          <span className={styles.dateWeekday}>{date.weekday}</span>
          <span className={styles.dateDay}>{date.day}</span>
          <span className={styles.dateMonth}>{date.month}</span>
        </div>
        {event.image ? <img className={styles.poster} src={event.image} alt="" /> : null}
        <div className={styles.info}>
          <p className={styles.title}>
            {event.title}
            {event.published ? (
              <StampPill tone="available">On the website</StampPill>
            ) : (
              <StampPill tone="neutral">Hidden</StampPill>
            )}
          </p>
          <p className={styles.meta}>
            {[eventDates(event, { withYear: isPast }), times, event.entry]
              .filter(Boolean)
              .join(' · ')}
          </p>
          {event.description ? <p className={styles.desc}>{event.description}</p> : null}
        </div>
        <div className={styles.actions}>
          <Button size="sm" variant="ghost" onClick={onEdit}>
            Edit
          </Button>
          <Button size="sm" variant="ghost" onClick={onTogglePublished}>
            {event.published ? 'Hide' : 'Show'}
          </Button>
          <Button size="sm" variant="ghost" onClick={onDelete}>
            Delete
          </Button>
        </div>
      </div>
    </StampCard>
  );
}
