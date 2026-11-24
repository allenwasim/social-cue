import { Navigate, NavLink, Outlet } from 'react-router';
import clsx from 'clsx';
import { useAuthContext } from '@/auth/useAuthContext';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import styles from './WebsitePage.module.css';

function useIsAdmin(): boolean {
  const auth = useAuthContext();
  return auth.status.state === 'authed' && auth.status.user.role === 'admin';
}

/**
 * What the public website shows, managed from the panel: events on the home
 * page (admins) and the games shelf (staff and admins).
 */
export function WebsitePage() {
  useDocumentTitle('Website — The Social Cue');
  const isAdmin = useIsAdmin();
  const tabs = [
    ...(isAdmin ? [{ to: '/website/events', label: 'Events' }] : []),
    { to: '/website/games', label: 'Games' },
  ];

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.heading}>Website</h1>
        <p className={styles.lede}>
          What visitors see at <a href="https://socialcue.in/home">socialcue.in</a>.
        </p>
      </header>
      {tabs.length > 1 ? (
        <nav className={styles.tabs} aria-label="Website sections">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={({ isActive }) => clsx(styles.tab, isActive && styles.tabActive)}
            >
              {tab.label}
            </NavLink>
          ))}
        </nav>
      ) : null}
      <Outlet />
    </div>
  );
}

/** /website on its own opens the first tab the user may use. */
export function WebsiteIndex() {
  return <Navigate to={useIsAdmin() ? '/website/events' : '/website/games'} replace />;
}
