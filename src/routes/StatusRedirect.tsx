import { Navigate, useSearchParams } from 'react-router';

/**
 * The old standalone /status page folded into the website: links shared as
 * /status land on the live-floor section, and /status?tab=games (printed on
 * game QR codes and old bookmarks) lands on the games shelf.
 */
export function StatusRedirect() {
  const [searchParams] = useSearchParams();
  const target = searchParams.get('tab') === 'games' ? '/home#games' : '/home#live';
  return <Navigate to={target} replace />;
}
