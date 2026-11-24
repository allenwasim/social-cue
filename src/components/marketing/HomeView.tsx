import type { FloorStatus } from '@/lib/schemas';
import { AboutSection } from './AboutSection';
import { NO_EVENTS, type HomeEvents } from '@/lib/events';
import { EventsSection } from './EventsSection';
import { Hero } from './Hero';
import { LiveFloorSection } from './LiveFloorSection';
import { LoungeSection } from './LoungeSection';
import { OfferingsSection } from './OfferingsSection';
import { ReviewsSection } from './ReviewsSection';
import { SitePage } from './SitePage';
import { StampBand } from './StampBand';
import { VisitSection } from './VisitSection';

export interface HomeViewProps {
  status: FloorStatus | null;
  loading: boolean;
  error: string | null;
  /** Null until mounted — see useClock. */
  now: Date | null;
  /**
   * Published events, coming up and past. Empty at build time and until they
   * load, so the prerendered page never has the section.
   */
  events?: HomeEvents;
}

/**
 * The public home page as a pure function of its data. It never touches
 * Firebase or the clock itself, which is what lets the build render it to
 * static HTML for /home and the browser hydrate that markup in place.
 */
export function HomeView({ status, loading, error, now, events = NO_EVENTS }: HomeViewProps) {
  const hasEvents = events.upcoming.length > 0 || events.past.length > 0;
  return (
    <SitePage now={now} showEvents={hasEvents}>
      <Hero />
      <AboutSection />
      <EventsSection upcoming={events.upcoming} past={events.past} />
      <OfferingsSection />
      <LiveFloorSection status={status} loading={loading} error={error} now={now} />
      <LoungeSection />
      <ReviewsSection />
      <VisitSection />
      <StampBand />
    </SitePage>
  );
}
