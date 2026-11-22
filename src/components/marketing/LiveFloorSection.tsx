import { StatusBadge } from '@/components/status/StatusBadge';
import { StatusFloorGrid } from '@/components/status/StatusFloorGrid';
import { summarizeStations } from '@/lib/floorSummary';
import { venueHoursFor } from '@/lib/venue';
import type { FloorStatus } from '@/lib/schemas';
import { Reveal } from './Reveal';
import { Section, SectionHeading } from './Section';
import styles from './LiveFloorSection.module.css';

interface LiveFloorSectionProps {
  status: FloorStatus | null;
  loading: boolean;
  error: string | null;
  /** Null until the page has mounted; the board waits for it. */
  now: Date | null;
}

/** The live floor plan, straight from the venue — old /status links land here. */
export function LiveFloorSection({ status, loading, error, now }: LiveFloorSectionProps) {
  return (
    <Section id="live" tone="tint" accent="olive">
      <Reveal>
        <SectionHeading
          sectionId="live"
          lede="Every table, live from the lounge. Check before you head over."
        >
          On the floor <em>right now</em>
        </SectionHeading>
      </Reveal>
      <Reveal delayMs={120}>{renderBody({ status, loading, error, now })}</Reveal>
    </Section>
  );
}

function renderBody({ status, loading, error, now }: LiveFloorSectionProps) {
  if (loading || !now) {
    return <p className={styles.quietNote}>Checking the floor…</p>;
  }
  if (error || !status) {
    return (
      <p className={styles.quietNote}>
        The live board is taking a breather — call us or just drop by, the hours are below.
      </p>
    );
  }
  if (!status.shopOpen) {
    const hours = venueHoursFor(now);
    return (
      <div className={styles.closedPanel}>
        <h3 className={styles.closedHeading}>We’re closed right now.</h3>
        <p className={styles.quietNote}>Doors open today at {hours.open} — see you tonight.</p>
      </div>
    );
  }

  const summary = summarizeStations(status);
  return (
    <div className={styles.board}>
      <div className={styles.pills}>
        <StatusBadge status="available">{summary.available} available</StatusBadge>
        <StatusBadge status="occupied">{summary.occupied} occupied</StatusBadge>
        {summary.billing > 0 ? (
          <StatusBadge status="billing">{summary.billing} billing</StatusBadge>
        ) : null}
      </div>
      <StatusFloorGrid status={status} now={now} className={styles.floorArea} />
    </div>
  );
}
