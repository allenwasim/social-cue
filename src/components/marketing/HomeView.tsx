import type { FloorStatus } from '@/lib/schemas';
import { AboutSection } from './AboutSection';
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
}

/**
 * The public home page as a pure function of its data. It never touches
 * Firebase or the clock itself, which is what lets the build render it to
 * static HTML for /home and the browser hydrate that markup in place.
 */
export function HomeView({ status, loading, error, now }: HomeViewProps) {
  return (
    <SitePage now={now}>
      <Hero />
      <AboutSection />
      <OfferingsSection />
      <LiveFloorSection status={status} loading={loading} error={error} now={now} />
      <LoungeSection />
      <ReviewsSection />
      <VisitSection />
      <StampBand />
    </SitePage>
  );
}
