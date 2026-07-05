import type { CSSProperties, ReactNode } from 'react';
import clsx from 'clsx';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import motion from '@/styles/motion.module.css';

interface RevealProps {
  children: ReactNode;
  className?: string | undefined;
  /** Staggers this block behind its siblings (transition-delay). */
  delayMs?: number;
}

/** Fades and lifts its content in the first time it scrolls into view. */
export function Reveal({ children, className, delayMs }: RevealProps) {
  const { ref, revealed } = useScrollReveal<HTMLDivElement>();
  const style = delayMs ? ({ '--reveal-delay': `${delayMs}ms` } as CSSProperties) : undefined;
  return (
    <div
      ref={ref}
      className={clsx(motion.reveal, revealed && motion.revealed, className)}
      style={style}
    >
      {children}
    </div>
  );
}
