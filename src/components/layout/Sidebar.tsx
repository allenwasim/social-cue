import { useEffect, useRef } from 'react';
import { NavLink } from 'react-router';
import clsx from 'clsx';
import { useAuthContext } from '@/auth/useAuthContext';
import { navFor } from './nav';
import styles from './Sidebar.module.css';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  desktop?: boolean;
}

export function Sidebar({ open, onClose, desktop = false }: SidebarProps) {
  const auth = useAuthContext();
  const items = auth.status.state === 'authed' ? navFor(auth.status.user.role) : [];
  const panel = useRef<HTMLElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || desktop) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
      }
      if (event.key !== 'Tab') return;
      const focusable = panel.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled)',
      );
      const first = focusable?.[0];
      const last = focusable?.[focusable.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || !panel.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || !panel.current?.contains(document.activeElement))
      ) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [open, desktop]);

  return (
    <>
      {open && !desktop ? (
        <button
          type="button"
          tabIndex={-1}
          className={styles.scrim}
          aria-label="Close navigation backdrop"
          onClick={onClose}
        />
      ) : null}
      <aside
        id="app-navigation"
        ref={panel}
        className={clsx(styles.sidebar, open && styles.sidebarOpen)}
        role={desktop ? undefined : 'dialog'}
        aria-modal={!desktop && open ? true : undefined}
        aria-label="Navigation"
        aria-hidden={!desktop && !open ? true : undefined}
        inert={!desktop && !open}
      >
        <div className={styles.drawerHeader}>
          <div>
            <p className={styles.eyebrow}>The Social Cue</p>
            <h2 className={styles.title}>Menu</h2>
          </div>
          {!desktop ? (
            <button
              ref={closeButton}
              type="button"
              className={styles.close}
              aria-label="Close navigation"
              onClick={onClose}
            >
              ×
            </button>
          ) : null}
        </div>
        <nav className={styles.nav} aria-label="All pages">
          {items.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) => clsx(styles.link, isActive && styles.linkActive)}
              onClick={onClose}
            >
              <span className={styles.icon} aria-hidden="true">
                {n.icon}
              </span>
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
        {auth.status.state === 'authed' ? (
          <div className={styles.account}>
            <span className={styles.accountRole}>
              {auth.status.user.role === 'shareholder'
                ? 'Shareholder · view only'
                : auth.status.user.role}
            </span>
            <span className={styles.accountEmail}>{auth.status.user.email}</span>
          </div>
        ) : null}
      </aside>
    </>
  );
}
