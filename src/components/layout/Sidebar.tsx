import { NavLink } from 'react-router';
import clsx from 'clsx';
import { useAuthContext } from '@/auth/useAuthContext';
import styles from './Sidebar.module.css';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  adminOnly?: boolean;
}

const NAV: NavItem[] = [
  { to: '/', label: 'Floor', icon: <IconFloor /> },
  { to: '/guests', label: 'Guests', icon: <IconGuests /> },
  { to: '/session-log', label: 'Session log', icon: <IconLog /> },
  { to: '/stock', label: 'Stock', icon: <IconStock /> },
  { to: '/pricing', label: 'Pricing', icon: <IconPricing /> },
  { to: '/games', label: 'Games', icon: <IconGames />, adminOnly: true },
  { to: '/accounts', label: 'Accounts', icon: <IconAccounts />, adminOnly: true },
  { to: '/analytics', label: 'Analytics', icon: <IconAnalytics />, adminOnly: true },
  { to: '/dashboard', label: 'Dashboard', icon: <IconDashboard />, adminOnly: true },
  { to: '/admin', label: 'Admin', icon: <IconAdmin />, adminOnly: true },
];

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const auth = useAuthContext();
  const isAdmin = auth.status.state === 'authed' && auth.status.user.role === 'admin';

  return (
    <>
      <div
        className={clsx(styles.scrim, open && styles.scrimOpen)}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className={clsx(styles.sidebar, open && styles.sidebarOpen)}>
        <nav className={styles.nav}>
          {NAV.filter((n) => !n.adminOnly || isAdmin).map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.to === '/'}
              className={({ isActive }) => clsx(styles.link, isActive && styles.linkActive)}
              onClick={onClose}
            >
              <span className={styles.icon}>{n.icon}</span>
              <span>{n.label}</span>
            </NavLink>
          ))}
        </nav>
      </aside>
    </>
  );
}

function IconFloor() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <rect x={3} y={3} width={14} height={14} rx={2} />
      <path d="M3 10 H17 M10 3 V17" />
    </svg>
  );
}
function IconGuests() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <circle cx={7} cy={8} r={3} />
      <path d="M2 17 c0 -3 3 -5 5 -5 s5 2 5 5" />
      <circle cx={14} cy={6} r={2} />
      <path d="M11 13 c1 -1 2 -2 3 -2 s4 1 4 4" />
    </svg>
  );
}
function IconLog() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <rect x={4} y={3} width={12} height={14} rx={2} />
      <path d="M7 7 H13 M7 10 H13 M7 13 H11" />
    </svg>
  );
}
function IconStock() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <path d="M3 6 L10 3 L17 6 V14 L10 17 L3 14 Z" />
      <path d="M3 6 L10 9 L17 6 M10 9 V17" />
    </svg>
  );
}
function IconPricing() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <path d="M4 10 L10 4 L17 4 L17 11 L11 17 Z" />
      <circle cx={14} cy={7} r={1} fill="currentColor" />
    </svg>
  );
}
function IconGames() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <rect x={3} y={6} width={14} height={10} rx={2} />
      <circle cx={7} cy={11} r={1.2} fill="currentColor" />
      <path d="M13 9.5 V12.5 M11.5 11 H14.5" />
    </svg>
  );
}
function IconAccounts() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <rect x={3} y={5} width={14} height={11} rx={1.5} />
      <path d="M3 9 H17" />
    </svg>
  );
}
function IconAnalytics() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <path d="M4 17 L4 9 M9 17 L9 5 M14 17 L14 12" />
    </svg>
  );
}
function IconDashboard() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <rect x={3} y={3} width={6} height={8} rx={1} />
      <rect x={3} y={13} width={6} height={4} rx={1} />
      <rect x={11} y={3} width={6} height={4} rx={1} />
      <rect x={11} y={9} width={6} height={8} rx={1} />
    </svg>
  );
}
function IconAdmin() {
  return (
    <svg
      width={20}
      height={20}
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
    >
      <path d="M10 3 L16 6 V11 c0 3 -3 5 -6 6 c-3 -1 -6 -3 -6 -6 V6 Z" />
    </svg>
  );
}
