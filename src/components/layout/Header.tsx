import { useEffect, useState } from 'react';
import { format } from 'date-fns';
import { useAuthContext } from '@/auth/useAuthContext';
import { Logo } from '@/components/brand';
import { Button } from '@/components/ui';
import { IconMoon, IconSun } from './navIcons';
import { useUIStore } from '@/store/useUIStore';
import styles from './Header.module.css';

interface HeaderProps {
  onMenuClick?: () => void;
  menuOpen?: boolean;
}

export function Header({ onMenuClick, menuOpen = false }: HeaderProps) {
  const auth = useAuthContext();
  const theme = useUIStore((s) => s.theme);
  const setTheme = useUIStore((s) => s.setTheme);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  async function handleSignOut() {
    setBusy(true);
    try {
      await auth.signOut();
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className={styles.header}>
      <div className={styles.left}>
        {onMenuClick ? (
          <button
            type="button"
            className={styles.menu}
            onClick={onMenuClick}
            aria-label="Open navigation"
            aria-expanded={menuOpen}
            aria-controls="app-navigation"
          >
            <svg
              width={22}
              height={22}
              viewBox="0 0 22 22"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path d="M3 6 H19 M3 11 H19 M3 16 H19" strokeLinecap="round" />
            </svg>
          </button>
        ) : null}
        <span className={styles.brand}>
          <Logo variant="mark" size={48} className={styles.brandMark} />
          <Logo variant="wordmark" size={48} className={styles.wordmark} />
        </span>
      </div>
      <div className={styles.right}>
        <time className={styles.date}>{format(new Date(), 'EEE, d MMM')}</time>
        <button
          type="button"
          className={styles.themeBtn}
          aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
          onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
        >
          {theme === 'light' ? <IconMoon /> : <IconSun />}
        </button>
        {auth.status.state === 'authed' ? (
          <div className={styles.user}>
            <span className={styles.email}>{auth.status.user.email}</span>
            <Button variant="ghost" size="sm" onClick={handleSignOut} disabled={busy}>
              Sign out
            </Button>
          </div>
        ) : null}
      </div>
    </header>
  );
}
