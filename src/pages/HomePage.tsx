import { useEffect, useState } from 'react';
import {
  AboutSection,
  GallerySection,
  GamesTeaserSection,
  Hero,
  LiveFloorSection,
  OfferingsSection,
  SiteFooter,
  SiteNav,
  VisitSection,
} from '@/components/marketing';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useGames } from '@/hooks/useGames';
import { usePublicFloorStatus } from '@/hooks/usePublicFloorStatus';
import styles from './HomePage.module.css';

/**
 * The public website. Reads only world-readable data (`public/floorStatus`
 * and `games`) — it must render fully for anonymous visitors and never
 * touch anything behind auth.
 */
export function HomePage() {
  useDocumentTitle('The Social Cue — Recreational Lounge, Kozhikode');
  const { status, loading, error } = usePublicFloorStatus();
  const { games } = useGames();
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <div id="top" className={styles.page}>
      <SiteNav />
      <main>
        <Hero now={now} />
        <AboutSection />
        <OfferingsSection />
        <LiveFloorSection status={status} loading={loading} error={error} now={now} />
        <GallerySection />
        <GamesTeaserSection games={games} />
        <VisitSection />
      </main>
      <SiteFooter />
    </div>
  );
}
