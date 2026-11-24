import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router';
import { BottomNav } from './BottomNav';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { InstallAppPrompt } from '@/components/InstallAppPrompt';
import { SessionModal } from '@/components/modals';
import { useAuthContext } from '@/auth/useAuthContext';
import { usePublicFloorStatusSync } from '@/hooks/usePublicFloorStatusSync';
import { FLOOR_PATH } from '@/routes/paths';
import styles from './PageLayout.module.css';

export function PageLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const auth = useAuthContext();
  const { pathname } = useLocation();
  const [desktop, setDesktop] = useState(
    () => window.matchMedia?.('(min-width: 1280px)').matches ?? false,
  );
  const closeNavigation = useCallback(() => setSidebarOpen(false), []);
  useEffect(() => {
    const media = window.matchMedia?.('(min-width: 1280px)');
    if (!media) return;
    const resize = () => {
      setDesktop(media.matches);
      setSidebarOpen(false);
    };
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);
  const drawerOpen = sidebarOpen && !desktop;

  // Keep public/floorStatus in sync while a staff browser is open.
  usePublicFloorStatusSync(
    auth.status.state === 'authed' && auth.status.user.role !== 'shareholder',
  );

  return (
    <div className={styles.shell} data-floor={pathname === FLOOR_PATH}>
      <Sidebar open={sidebarOpen} desktop={desktop} onClose={closeNavigation} />
      <div className={styles.column} inert={drawerOpen}>
        <Header onMenuClick={() => setSidebarOpen(true)} menuOpen={drawerOpen} />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
      <BottomNav onMore={() => setSidebarOpen(true)} moreOpen={drawerOpen} />
      <InstallAppPrompt />
      {auth.status.state === 'authed' && auth.status.user.role !== 'shareholder' ? (
        <SessionModal />
      ) : null}
    </div>
  );
}
