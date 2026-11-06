import { NavLink, useLocation } from 'react-router';
import clsx from 'clsx';
import { useAuthContext } from '@/auth/useAuthContext';
import { bottomBarFor, isNavActive } from './nav';
import styles from './BottomNav.module.css';

interface BottomNavProps {
  /** Opens the full drawer for everything not pinned to the bar. */
  onMore: () => void;
  moreOpen: boolean;
}

/**
 * Phone-only bar holding the pages a role uses all shift, within thumb reach.
 * Wider screens keep the drawer/sidebar; CSS hides the bar there.
 */
export function BottomNav({ onMore, moreOpen }: BottomNavProps) {
  const auth = useAuthContext();
  const { pathname } = useLocation();
  if (auth.status.state !== 'authed') return null;

  const items = bottomBarFor(auth.status.user.role);
  // Highlight More when the open page lives in the drawer, so the bar always
  // shows where you are.
  const elsewhere = !items.some((n) => isNavActive(n.to, pathname));

  return (
    <nav className={styles.bar} aria-label="Main" data-bottom-nav inert={moreOpen}>
      {items.map((n) => (
        <NavLink
          key={n.to}
          to={n.to}
          end={n.to === '/'}
          className={({ isActive }) => clsx(styles.item, isActive && styles.active)}
        >
          <span className={styles.icon}>{n.icon}</span>
          <span className={styles.label}>{n.shortLabel ?? n.label}</span>
        </NavLink>
      ))}
      <button
        type="button"
        className={clsx(styles.item, (elsewhere || moreOpen) && styles.active)}
        onClick={onMore}
        aria-expanded={moreOpen}
        aria-controls="app-navigation"
        aria-label="More pages"
      >
        <span className={styles.icon}>
          <IconMore />
        </span>
        <span className={styles.label} aria-hidden="true">
          More
        </span>
      </button>
    </nav>
  );
}

function IconMore() {
  return (
    <svg width={20} height={20} viewBox="0 0 20 20" fill="currentColor">
      <circle cx={4.5} cy={10} r={1.6} />
      <circle cx={10} cy={10} r={1.6} />
      <circle cx={15.5} cy={10} r={1.6} />
    </svg>
  );
}
