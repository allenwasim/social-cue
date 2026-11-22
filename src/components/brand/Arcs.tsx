import type { CSSProperties } from 'react';
import clsx from 'clsx';
import styles from './Arcs.module.css';

export type ArcColor = 'marigold' | 'rust' | 'crimson' | 'maroon' | 'teal' | 'paper';

interface ArcsProps {
  /** Outer to inner. */
  bands: readonly ArcColor[];
  /** The dome inside the innermost band — usually the colour of the next surface. */
  core: ArcColor;
}

/**
 * The seventies sunrise: concentric half-rings in stamp colours, drawn as
 * nested ellipses so every edge is the browser's own anti-aliased
 * border-radius. It fills its container; the caller places and sizes that
 * container, and the rings' widest point sits on its bottom edge.
 */
export function Arcs({ bands, core }: ArcsProps) {
  const rings = [...bands, core];
  return (
    <div className={styles.arcs} aria-hidden="true">
      {rings.map((color, index) => (
        <span
          key={`${color}-${index}`}
          className={clsx(styles.ring, styles[color])}
          style={{ '--ring': index } as CSSProperties}
        />
      ))}
    </div>
  );
}
