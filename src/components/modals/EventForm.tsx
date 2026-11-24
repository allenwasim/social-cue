import { useRef, useState, type FormEvent } from 'react';
import { Button, Input } from '@/components/ui';
import { EVENT_LIMITS, eventInputError, eventInputOf, type EventInput } from '@/lib/events';
import { saveEvent } from '@/lib/eventActions';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import { fileToDownscaledDataUrl } from '@/lib/image';
import type { SiteEvent } from '@/lib/schemas';
import styles from './EventForm.module.css';

/** Pictures are stored in the event document; the rules cap them at 300 kB. */
const MAX_POSTER_CHARS = 290_000;

const EMPTY: EventInput = {
  title: '',
  date: '',
  endDate: '',
  startTime: '',
  endTime: '',
  description: '',
  entry: '',
  link: '',
  image: undefined,
  published: true,
};

interface EventFormProps {
  /** The event to edit; omit to add one. */
  event?: SiteEvent;
  onDone: () => void;
}

/** Admin form for an event on the website's home page. */
export function EventForm({ event, onDone }: EventFormProps) {
  const [form, setForm] = useState<EventInput>(() => (event ? eventInputOf(event) : EMPTY));
  const [busy, setBusy] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function set<K extends keyof EventInput>(key: K, value: EventInput[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function onPoster(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    setError(null);
    setProcessing(true);
    try {
      const url = await fileToDownscaledDataUrl(file);
      if (url.length > MAX_POSTER_CHARS) {
        setError('That image is too detailed to store even after shrinking. Try a smaller one.');
        return;
      }
      set('image', url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read that image.');
    } finally {
      setProcessing(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = eventInputError(form);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await saveEvent(event?.id ?? null, form);
      onDone();
    } catch (err) {
      setError(
        err instanceof Error ? describeFirestoreError(err.message) : 'Could not save the event.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.form} onSubmit={(e) => void submit(e)}>
      <p className={styles.hint}>
        Past events are welcome too, like a match screening or last month&apos;s tournament: give
        them their dates and a photo, and they show under &ldquo;Lately at the lounge&rdquo;.
      </p>
      <Input
        label="Title"
        placeholder="e.g. Catan tournament"
        maxLength={EVENT_LIMITS.title}
        value={form.title}
        onChange={(e) => set('title', e.target.value)}
        autoFocus={!event}
      />
      <div className={styles.when}>
        <Input
          label="Date"
          type="date"
          value={form.date}
          onChange={(e) => set('date', e.target.value)}
        />
        <Input
          label="Runs until (optional)"
          type="date"
          min={form.date || undefined}
          value={form.endDate}
          onChange={(e) => set('endDate', e.target.value)}
        />
        <Input
          label="Starts (optional)"
          type="time"
          value={form.startTime}
          onChange={(e) => set('startTime', e.target.value)}
        />
        <Input
          label="Ends (optional)"
          type="time"
          value={form.endTime}
          onChange={(e) => set('endTime', e.target.value)}
        />
      </div>
      <Input
        label="Entry (optional)"
        placeholder="Free, ₹200 per team…"
        maxLength={EVENT_LIMITS.entry}
        value={form.entry}
        onChange={(e) => set('entry', e.target.value)}
      />
      <label className={styles.field}>
        <span className={styles.label}>What&apos;s happening</span>
        <textarea
          className={styles.textarea}
          rows={4}
          maxLength={EVENT_LIMITS.description}
          placeholder="One or two sentences: the game, the format, what to bring."
          value={form.description}
          onChange={(e) => set('description', e.target.value)}
        />
        <span className={styles.hint}>
          {form.description.length}/{EVENT_LIMITS.description}
        </span>
      </label>
      <Input
        label="Link for details or sign-ups (optional)"
        placeholder="instagram.com/…"
        inputMode="url"
        value={form.link}
        onChange={(e) => set('link', e.target.value)}
        hint="Without a link, upcoming events show the lounge's phone number to book."
      />

      <div className={styles.field}>
        <span className={styles.label}>Poster or photo (optional)</span>
        {form.image ? (
          <div className={styles.poster}>
            <img src={form.image} alt="Event poster or photo" />
            <Button size="sm" variant="ghost" onClick={() => set('image', undefined)}>
              Remove picture
            </Button>
          </div>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          aria-label="Upload a poster or photo"
          onChange={(e) => void onPoster(e.target.files)}
          disabled={processing}
        />
        {processing ? <span className={styles.hint}>Shrinking the image…</span> : null}
      </div>

      <label className={styles.check}>
        <input
          type="checkbox"
          checked={form.published}
          onChange={(e) => set('published', e.target.checked)}
        />
        Show on the website
      </label>

      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <div className={styles.actions}>
        <Button variant="ghost" onClick={onDone} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={busy || processing}>
          {busy ? 'Saving…' : event ? 'Save changes' : 'Add event'}
        </Button>
      </div>
    </form>
  );
}
