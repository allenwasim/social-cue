import type { ReactNode } from 'react';
import type { UserRole } from '@/lib/schemas';
import { FLOOR_PATH } from '@/routes/paths';
import {
  IconFloor,
  IconGuests,
  IconLog,
  IconStock,
  IconPricing,
  IconWebsite,
  IconAccounts,
  IconExpenses,
  IconAnalytics,
  IconDashboard,
  IconAdmin,
} from './navIcons';

export interface NavItem {
  to: string;
  label: string;
  /** Fits a bottom-bar slot when the full label doesn't. */
  shortLabel?: string;
  icon: ReactNode;
  roles: readonly UserRole[];
}

const EVERYONE: readonly UserRole[] = ['staff', 'admin', 'shareholder'];

/** Every page in the signed-in app, in drawer order, with who may open it. */
const NAV: NavItem[] = [
  { to: FLOOR_PATH, label: 'Floor', icon: <IconFloor />, roles: EVERYONE },
  { to: '/guests', label: 'Guests', icon: <IconGuests />, roles: EVERYONE },
  {
    to: '/session-log',
    label: 'Session log',
    shortLabel: 'Log',
    icon: <IconLog />,
    roles: EVERYONE,
  },
  { to: '/stock', label: 'Stock', icon: <IconStock />, roles: EVERYONE },
  { to: '/pricing', label: 'Pricing', icon: <IconPricing />, roles: EVERYONE },
  { to: '/website', label: 'Website', icon: <IconWebsite />, roles: EVERYONE },
  // Admins log expenses from Accounts; this entry point is for staff.
  { to: '/expenses', label: 'Expenses', icon: <IconExpenses />, roles: ['staff'] },
  { to: '/accounts', label: 'Accounts', icon: <IconAccounts />, roles: ['admin', 'shareholder'] },
  {
    to: '/analytics',
    label: 'Analytics',
    icon: <IconAnalytics />,
    roles: ['admin', 'shareholder'],
  },
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: <IconDashboard />,
    roles: ['admin', 'shareholder'],
  },
  { to: '/admin', label: 'Admin', icon: <IconAdmin />, roles: ['admin'] },
];

/**
 * The pages each role uses all shift, pinned to the phone bottom bar; the
 * rest stay one tap away behind More (the drawer).
 */
const BOTTOM_BAR: Record<UserRole, readonly string[]> = {
  staff: [FLOOR_PATH, '/session-log', '/stock', '/expenses'],
  admin: [FLOOR_PATH, '/session-log', '/stock', '/accounts'],
  shareholder: [FLOOR_PATH, '/accounts', '/analytics', '/dashboard'],
};

export function navFor(role: UserRole): NavItem[] {
  return NAV.filter((n) => n.roles.includes(role));
}

export function bottomBarFor(role: UserRole): NavItem[] {
  const pinned = BOTTOM_BAR[role];
  return navFor(role)
    .filter((n) => pinned.includes(n.to))
    .sort((a, b) => pinned.indexOf(a.to) - pinned.indexOf(b.to));
}

/** Whether `pathname` is the page `to` (or a page beneath it). */
export function isNavActive(to: string, pathname: string): boolean {
  return pathname === to || pathname.startsWith(`${to}/`);
}
