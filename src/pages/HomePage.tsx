import { useEffect, useState } from 'react';
import { useLocation } from 'react-router';
import {
  AboutSection,
  GallerySection,
  GamesSection,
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
  const { hash } = useLocation();

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Old /status and /status?tab=games links redirect here with a #live or
  // #games hash — jump straight to that section once the page is mounted.
  useEffect(() => {
    if (!hash) return;
    document.querySelector(hash)?.scrollIntoView({ block: 'start' });
  }, [hash]);

  return (
    <div id="top" className={styles.page}>
      <SiteNav />
      <main>
        <Hero now={now} />
        <AboutSection />
        <OfferingsSection />
        <LiveFloorSection status={status} loading={loading} error={error} now={now} />
        <GallerySection />
        <GamesSection games={games} />
        <VisitSection />
      </main>
      <SiteFooter />
    </div>
  );
}
