import { StampPill } from '@/components/ui';
import { StatusFloorGrid } from '@/components/status/StatusFloorGrid';
import { WorldCupBanner } from '@/components/status/WorldCupBanner';
import { summarizeStations } from '@/lib/floorSummary';
import { venueHoursFor } from '@/lib/venue';
import type { FloorStatus } from '@/lib/schemas';
import { Reveal } from './Reveal';
import { Section } from './Section';
import styles from './LiveFloorSection.module.css';

interface LiveFloorSectionProps {
  status: FloorStatus | null;
  loading: boolean;
  error: string | null;
  now: Date;
}

/** The live floor plan, straight from the venue — old /status links land here. */
export function LiveFloorSection({ status, loading, error, now }: LiveFloorSectionProps) {
  return (
    <Section
      id="live"
      number="03"
      title="On the floor right now"
      accent="green"
      lede="Live from the lounge — every table, updated as it happens."
      tone="tint"
    >
      <Reveal delayMs={120}>{renderBody({ status, loading, error, now })}</Reveal>
      <Reveal delayMs={200}>
        <WorldCupBanner />
      </Reveal>
    </Section>
  );
}

function renderBody({ status, loading, error, now }: LiveFloorSectionProps) {
  if (loading) {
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
        <h3 className={styles.closedHeading}>We&apos;re closed right now.</h3>
        <p className={styles.quietNote}>Doors open today at {hours.open} — see you tonight.</p>
      </div>
    );
  }

  const summary = summarizeStations(status);
  return (
    <div className={styles.board}>
      <div className={styles.pills}>
        <StampPill tone="available">{summary.available} available</StampPill>
        <StampPill tone="occupied">{summary.occupied} occupied</StampPill>
        <StampPill tone="billing">{summary.billing} billing</StampPill>
      </div>
      <StatusFloorGrid status={status} now={now} className={styles.floorArea} />
    </div>
  );
}
