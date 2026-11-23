import type { ReactNode } from 'react';
import clsx from 'clsx';
import { useScrollReveal } from '@/hooks/useScrollReveal';
import motion from '@/styles/motion.module.css';

/**
 * The website's two entrances (see motion.module.css), each kept for one
 * section so they never become a pattern:
 * - `press`: descendants carrying `motion.pressItem` are pressed onto the
 *   page like stamps, in --press-order.
 * - `iris`: the block's content opens like a projector lens.
 */
export type RevealEffect = 'press' | 'iris';

interface RevealProps {
  effect: RevealEffect;
  children: ReactNode;
  className?: string | undefined;
}

/** Plays its entrance once, the first time the block scrolls into view. */
export function Reveal({ effect, children, className }: RevealProps) {
  const { ref, revealed } = useScrollReveal<HTMLDivElement>();
  return (
    <div ref={ref} className={clsx(motion[effect], revealed && motion.revealed, className)}>
      {children}
    </div>
  );
}
