import clsx from 'clsx';
import styles from './Logo.module.css';

export type LogoVariant = 'wordmark' | 'stacked' | 'lockup';

interface LogoProps {
  /** Rendered height in px. */
  size?: number;
  variant?: LogoVariant;
  className?: string;
}

const SRC: Record<LogoVariant, string> = {
  wordmark: '/logo-wordmark.jpg', // "THE SOCIAL CUE · RECREATIONAL LOUNGE"
  stacked: '/logo-stacked.jpg', // stamps row over the wordmark
  lockup: '/logo-lockup.jpg', // stamps grid beside the wordmark
};

/**
 * The Social Cue brand lockup. The official artwork ships on a cream backdrop;
 * `mix-blend-mode: multiply` (in the stylesheet) melts that backdrop into the
 * surrounding paper so it sits cleanly without a visible rectangle.
 */
export function Logo({ size = 40, variant = 'wordmark', className }: LogoProps) {
  return (
    <img
      className={clsx(styles.logo, className)}
      src={SRC[variant]}
      alt="The Social Cue — Recreational Lounge"
      style={{ height: size }}
    />
  );
}
