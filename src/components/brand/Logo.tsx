import clsx from 'clsx';
import styles from './Logo.module.css';

interface LogoProps {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}

/**
 * The Social Cue brand mark — the reworked six-stamp grid (public/logo.png,
 * trimmed from rework.jpg) beside the wordmark.
 */
export function Logo({ size = 48, showWordmark = true, className }: LogoProps) {
  return (
    <div
      className={clsx(styles.logo, className)}
      style={{ ['--logo-size' as string]: `${size}px` }}
    >
      <img
        className={styles.mark}
        src="/logo.png"
        alt="The Social Cue"
        width={size}
        height={size}
      />
      {showWordmark ? (
        <div className={styles.wordmark}>
          <span>THE</span>
          <span>SOCIAL</span>
          <span>CUE.</span>
        </div>
      ) : null}
    </div>
  );
}
