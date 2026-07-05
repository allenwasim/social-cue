import { useCallback, useRef, useState } from 'react';

/**
 * One observer serves every revealed element; entries are one-shot, so the
 * element is unobserved the moment it fires.
 */
let observer: IntersectionObserver | null = null;
const pending = new Map<Element, () => void>();

function observe(el: Element, onReveal: () => void): void {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const cb = pending.get(entry.target);
        pending.delete(entry.target);
        observer?.unobserve(entry.target);
        cb?.();
      }
    },
    { threshold: 0.15, rootMargin: '0px 0px -8% 0px' },
  );
  pending.set(el, onReveal);
  observer.observe(el);
}

function skipAnimation(): boolean {
  return (
    typeof IntersectionObserver === 'undefined' ||
    (typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  );
}

export interface ScrollReveal<T extends HTMLElement> {
  ref: (node: T | null) => void;
  revealed: boolean;
}

/**
 * Reveals an element once it scrolls into view. Pair with the `reveal` /
 * `revealed` classes from `src/styles/motion.module.css`. When the visitor
 * prefers reduced motion (or IntersectionObserver is unavailable) the element
 * is revealed immediately — the CSS side guards itself the same way.
 */
export function useScrollReveal<T extends HTMLElement>(): ScrollReveal<T> {
  const [revealed, setRevealed] = useState(false);
  const nodeRef = useRef<T | null>(null);

  const ref = useCallback((node: T | null) => {
    const prev = nodeRef.current;
    if (prev) {
      pending.delete(prev);
      observer?.unobserve(prev);
    }
    nodeRef.current = node;
    if (!node) return;
    if (skipAnimation()) {
      setRevealed(true);
      return;
    }
    observe(node, () => setRevealed(true));
  }, []);

  return { ref, revealed };
}
