import { Navigate, useSearchParams } from 'react-router';
import { SHELF_PATH } from '@/lib/seo';

/**
 * The old standalone /status page folded into the website: links shared as
 * /status land on the live-floor section, and /status?tab=games (printed on
 * game QR codes and old bookmarks) lands on the games shelf page.
 */
export function StatusRedirect() {
  const [searchParams] = useSearchParams();
  const target = searchParams.get('tab') === 'games' ? SHELF_PATH : '/home#live';
  return <Navigate to={target} replace />;
}
