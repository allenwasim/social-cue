import type { ReactNode } from 'react';
import clsx from 'clsx';
import type { PublicStationStatus } from '@/lib/schemas';
import styles from './StatusBadge.module.css';

interface StatusBadgeProps {
  status: PublicStationStatus;
  children: ReactNode;
  className?: string | undefined;
}

/** A status tag in bold words on a light tint of its colour: free, in use or billing. */
export function StatusBadge({ status, children, className }: StatusBadgeProps) {
  return <span className={clsx(styles.badge, styles[status], className)}>{children}</span>;
}
