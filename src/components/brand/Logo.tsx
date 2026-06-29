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
  wordmark: '/logo-wordmark-clear.png', // "THE SOCIAL CUE · RECREATIONAL LOUNGE"
  stacked: '/logo-stacked-clear.png', // stamps row over the wordmark
  lockup: '/logo-lockup-clear.png', // stamps grid beside the wordmark
};

/**
 * The Social Cue brand lockup. The official artwork has had its cream backdrop
 * flood-filled to transparency, so it drops onto any surface cleanly.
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
