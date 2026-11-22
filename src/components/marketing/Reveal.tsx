import type { CSSProperties, ReactNode } from 'react';
import clsx from 'clsx';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import motion from '@/styles/motion.module.css';

interface RevealProps {
  children: ReactNode;
  className?: string | undefined;
  /** Staggers this block behind its siblings (transition-delay). */
  delayMs?: number;
  /** Render as a list item when the revealed block is one entry of a list. */
  as?: 'div' | 'li';
}

/** Fades and lifts its content in the first time it scrolls into view. */
export function Reveal({ children, className, delayMs, as: Tag = 'div' }: RevealProps) {
  const { ref, revealed } = useScrollReveal<HTMLElement>();
  const style = delayMs ? ({ '--reveal-delay': `${delayMs}ms` } as CSSProperties) : undefined;
  return (
    <Tag
      ref={ref}
      className={clsx(motion.reveal, revealed && motion.revealed, className)}
      style={style}
    >
      {children}
    </Tag>
  );
}
