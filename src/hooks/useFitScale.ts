import { useCallback, useRef, useState } from 'react';

/** The factor that shrinks content `natural` px tall into `available` px; never enlarges. */
export function fitScale(available: number, natural: number): number {
  if (available <= 0 || natural <= 0) return 1;
  return Math.min(1, available / natural);
}

export interface FitScale {
  /** Ref for the box whose height is the space on offer. */
  boxRef: (node: HTMLElement | null) => void;
  /** Ref for the content, measured at its natural (unscaled) height. */
  contentRef: (node: HTMLElement | null) => void;
  /** 1 until both elements are attached and measured; never above 1. */
  scale: number;
}

/**
 * How far content must shrink to fit its box's height, so it can be scaled
 * down whole (same proportions, same arrangement) instead of being cut off or
 * scrolled. Pair it with a CSS transform: transforms leave layout alone, so
 * applying the scale never changes what is measured. Measures as soon as both
 * refs attach, before the first paint, and again whenever either element
 * resizes. Without ResizeObserver the scale stays 1.
 */
export function useFitScale(): FitScale {
  const [scale, setScale] = useState(1);
  const box = useRef<HTMLElement | null>(null);
  const content = useRef<HTMLElement | null>(null);
  const observer = useRef<ResizeObserver | null>(null);

  const watch = useCallback(() => {
    observer.current?.disconnect();
    observer.current = null;
    const boxNode = box.current;
    const contentNode = content.current;
    if (!boxNode || !contentNode || typeof ResizeObserver === 'undefined') return;
    const measure = () => setScale(fitScale(boxNode.clientHeight, contentNode.offsetHeight));
    observer.current = new ResizeObserver(measure);
    observer.current.observe(boxNode);
    observer.current.observe(contentNode);
    measure();
  }, []);

  const boxRef = useCallback(
    (node: HTMLElement | null) => {
      box.current = node;
      watch();
    },
    [watch],
  );

  const contentRef = useCallback(
    (node: HTMLElement | null) => {
      content.current = node;
      watch();
    },
    [watch],
  );

  return { boxRef, contentRef, scale };
}
