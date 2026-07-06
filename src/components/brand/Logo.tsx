import clsx from 'clsx';
import styles from './Logo.module.css';

export type LogoVariant = 'wordmark' | 'stacked' | 'lockup' | 'mark';

interface LogoProps {
  /** Rendered height in px. */
  size?: number;
  variant?: LogoVariant;
  className?: string | undefined;
}

const SRC: Record<LogoVariant, string> = {
  wordmark: '/logo-wordmark-clear.png', // "THE SOCIAL CUE · RECREATIONAL LOUNGE"
  stacked: '/logo-stacked-clear.png', // stamps row over the wordmark
  lockup: '/logo-lockup-clear.png', // stamps grid beside the wordmark
  mark: '/logo-mark-clear.png', // the six-stamp grid only
};

// Maroon recoloured to cream so the wordmark reads on dark surfaces. The mark is
// already colourful, so it stays the same in both themes.
const SRC_DARK: Record<LogoVariant, string> = {
  wordmark: '/logo-wordmark-dark.png',
  stacked: '/logo-stacked-dark.png',
  lockup: '/logo-lockup-dark.png',
  mark: '/logo-mark-clear.png',
};

/**
 * The Social Cue brand lockup. The cream backdrop is flood-filled to
 * transparency so it drops onto any surface; a dark-theme variant (maroon
 * recoloured to cream) is swapped in via CSS when `data-theme="dark"`.
 */
export function Logo({ size = 40, variant = 'wordmark', className }: LogoProps) {
  return (
    <span className={clsx(styles.wrap, className)} style={{ height: size }}>
      <img
        className={clsx(styles.logo, styles.light)}
        src={SRC[variant]}
        alt="The Social Cue — Recreational Lounge"
        style={{ height: size }}
      />
      <img
        className={clsx(styles.logo, styles.dark)}
        src={SRC_DARK[variant]}
        alt=""
        aria-hidden="true"
        style={{ height: size }}
      />
    </span>
  );
}
