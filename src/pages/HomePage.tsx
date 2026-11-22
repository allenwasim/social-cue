import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { HomeView } from '@/components/marketing';
import { useClock } from '@/hooks/useClock';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { usePublicFloorStatus } from '@/hooks/usePublicFloorStatus';
import { HOME_META, SHELF_PATH } from '@/lib/seo';

/**
 * The public home page. Reads only the world-readable `public/floorStatus`
 * doc — it must render fully for anonymous visitors and never touch anything
 * behind auth. All markup lives in HomeView so the build can prerender it;
 * this component only supplies live data.
 */
export function HomePage() {
  useDocumentTitle(HOME_META.title);
  const { status, loading, error } = usePublicFloorStatus();
  const now = useClock();
  const { hash } = useLocation();
  const navigate = useNavigate();

  // Old /status links redirect here with a #live hash, and pages that link
  // into a section arrive with one — jump to it once the page is mounted.
  // The games shelf used to be the #games section; bookmarks of it move on
  // to its own page. Both run after hydration, so the prerendered markup is
  // adopted first.
  useEffect(() => {
    if (!hash) return;
    if (hash === '#games') {
      void navigate(SHELF_PATH, { replace: true });
      return;
    }
    document.querySelector(hash)?.scrollIntoView({ block: 'start' });
  }, [hash, navigate]);

  return <HomeView status={status} loading={loading} error={error} now={now} />;
}
