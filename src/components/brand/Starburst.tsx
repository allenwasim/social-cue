import type { ReactNode } from 'react';
import clsx from 'clsx';
import styles from './Starburst.module.css';

/*
 * 18-point burst in a 100×100 box. Precomputed rather than generated with
 * Math.sin/cos so server-rendered and hydrated markup can never differ in the
 * last decimal between JavaScript engines.
 */
const BURST_POINTS =
  '50.0,0.0 57.2,9.1 67.1,3.0 70.8,14.1 82.1,11.7 81.8,23.3 93.3,25.0 89.0,35.8 99.2,41.3 91.5,50.0 99.2,58.7 89.0,64.2 93.3,75.0 81.8,76.7 82.1,88.3 70.8,85.9 67.1,97.0 57.2,90.9 50.0,100.0 42.8,90.9 32.9,97.0 29.2,85.9 17.9,88.3 18.2,76.7 6.7,75.0 11.0,64.2 0.8,58.7 8.5,50.0 0.8,41.3 11.0,35.8 6.7,25.0 18.2,23.3 17.9,11.7 29.3,14.1 32.9,3.0 42.8,9.1';

interface StarburstProps {
  children: ReactNode;
  className?: string | undefined;
}

/** The sticker: a marigold burst slapped onto a corner, with a short line of marquee text. */
export function Starburst({ children, className }: StarburstProps) {
  return (
    <span className={clsx(styles.burst, className)}>
      <svg className={styles.shape} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <polygon points={BURST_POINTS} />
      </svg>
      <span className={styles.label}>{children}</span>
    </span>
  );
}
