import { useId } from 'react';
import clsx from 'clsx';
import { StampIcon, type StampKind } from './StampIcon';
import styles from './SymbolPrint.module.css';

/** One tile of the print: the logo's six symbols, staggered and tilted. */
const TILE = { width: 360, height: 240 };

const PLACEMENTS: readonly { kind: StampKind; x: number; y: number; rotate: number }[] = [
  { kind: 'dice', x: 24, y: 28, rotate: -12 },
  { kind: 'cards', x: 144, y: 36, rotate: 9 },
  { kind: 'eightBall', x: 264, y: 24, rotate: 0 },
  { kind: 'carrom', x: 84, y: 150, rotate: 7 },
  { kind: 'controller', x: 192, y: 156, rotate: -8 },
  { kind: 'projector', x: 300, y: 148, rotate: 12 },
];

const ICON_SIZE = 44;

interface SymbolPrintProps {
  /** Paper ink for the coloured bands; maroon for white sections. */
  ink?: 'paper' | 'maroon';
  /** Fade the print in from the top edge, where the section meets the one above. */
  fadeTop?: boolean;
  className?: string | undefined;
}

/**
 * A faint wallpaper of the logo's symbols. It fills its nearest positioned
 * ancestor and sits behind the content at z-index -1, so that ancestor needs
 * `isolation: isolate`. Set --stamp-icon-bg to the surface colour so
 * overlapping card outlines stay clean. Phones draw the tiles smaller, so a
 * narrow screen still shows a full spread of symbols.
 */
export function SymbolPrint({ ink = 'paper', fadeTop = false, className }: SymbolPrintProps) {
  const patternId = `symbol-print-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  return (
    <svg
      className={clsx(styles.print, styles[ink], fadeTop && styles.fadeTop, className)}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <pattern
          id={patternId}
          width={TILE.width}
          height={TILE.height}
          patternUnits="userSpaceOnUse"
        >
          {PLACEMENTS.map(({ kind, x, y, rotate }) => (
            <g
              key={kind}
              transform={`translate(${x} ${y}) rotate(${rotate} ${ICON_SIZE / 2} ${ICON_SIZE / 2})`}
            >
              <StampIcon kind={kind} size={ICON_SIZE} />
            </g>
          ))}
        </pattern>
      </defs>
      {/* Oversized so it still covers the box when phones draw the tiles smaller; the svg clips it. */}
      <g className={styles.tiles}>
        <rect width="200%" height="200%" fill={`url(#${patternId})`} />
      </g>
    </svg>
  );
}
