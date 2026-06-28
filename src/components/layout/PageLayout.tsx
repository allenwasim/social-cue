import { useState } from 'react';
import { Outlet } from 'react-router';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { SessionModal } from '@/components/modals';
import { useAuthContext } from '@/auth/useAuthContext';
import { usePublicFloorStatusSync } from '@/hooks/usePublicFloorStatusSync';
import styles from './PageLayout.module.css';

export function PageLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const auth = useAuthContext();

  // Keep public/floorStatus in sync while a staff browser is open.
  usePublicFloorStatusSync(auth.status.state === 'authed');

  return (
    <div className={styles.shell}>
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className={styles.column}>
        <Header onMenuClick={() => setSidebarOpen(true)} />
        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
      <SessionModal />
    </div>
  );
}
