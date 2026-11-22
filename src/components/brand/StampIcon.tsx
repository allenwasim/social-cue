import type { ReactElement } from 'react';

/** The six stamps in the logo lockup, in lockup order. */
export type StampKind = 'dice' | 'cards' | 'eightBall' | 'carrom' | 'controller' | 'projector';

interface StampIconProps {
  kind: StampKind;
  size?: number;
  className?: string | undefined;
}

const DOT = { fill: 'currentColor', stroke: 'none' } as const;

/*
 * Line drawings of the six stamp motifs. Cards overlap, so the front card is
 * filled with --stamp-icon-bg (the colour of the stamp it sits on).
 */
const GLYPHS: Record<StampKind, ReactElement> = {
  dice: (
    <>
      <rect x="5" y="17" width="20" height="20" rx="4" />
      <circle cx="10.5" cy="22.5" r="1.7" {...DOT} />
      <circle cx="15" cy="27" r="1.7" {...DOT} />
      <circle cx="19.5" cy="31.5" r="1.7" {...DOT} />
      <g transform="rotate(18 33 17)">
        <rect x="24" y="8" width="18" height="18" rx="3.5" />
        <circle cx="29" cy="13" r="1.6" {...DOT} />
        <circle cx="37" cy="13" r="1.6" {...DOT} />
        <circle cx="29" cy="21" r="1.6" {...DOT} />
        <circle cx="37" cy="21" r="1.6" {...DOT} />
      </g>
    </>
  ),
  cards: (
    <>
      <rect x="8" y="10" width="20" height="28" rx="3" transform="rotate(-12 18 24)" />
      <g transform="rotate(8 30 25)">
        <rect
          x="20"
          y="11"
          width="20"
          height="28"
          rx="3"
          style={{ fill: 'var(--stamp-icon-bg, transparent)' }}
        />
        <path d="M30 30.5c-5.2-3.4-6.4-6.6-4.6-8.6 1.5-1.6 3.6-1 4.6.7 1-1.7 3.1-2.3 4.6-.7 1.8 2 .6 5.2-4.6 8.6z" />
      </g>
    </>
  ),
  eightBall: (
    <>
      <circle cx="24" cy="24" r="16" />
      <circle cx="24" cy="22" r="7" />
      <circle cx="24" cy="19.7" r="1.9" />
      <circle cx="24" cy="24.1" r="2.4" />
    </>
  ),
  carrom: (
    <>
      <rect x="7" y="7" width="34" height="34" rx="2" />
      <rect x="11" y="11" width="26" height="26" rx="1" />
      <circle cx="24" cy="24" r="5" />
      <circle cx="13.5" cy="13.5" r="1.8" {...DOT} />
      <circle cx="34.5" cy="13.5" r="1.8" {...DOT} />
      <circle cx="13.5" cy="34.5" r="1.8" {...DOT} />
      <circle cx="34.5" cy="34.5" r="1.8" {...DOT} />
      <path d="M16.5 16.5l3.5 3.5M31.5 16.5L28 20M16.5 31.5L20 28M31.5 31.5L28 28" />
    </>
  ),
  controller: (
    <>
      <path d="M24 8.5l4.6 7.8h-9.2z" />
      <circle cx="35.5" cy="24" r="4.3" />
      <path d="M20.6 30.6l6.8 6.8M27.4 30.6l-6.8 6.8" />
      <rect x="8.5" y="20" width="8" height="8" rx="0.8" />
    </>
  ),
  projector: (
    <>
      <rect x="5" y="16" width="38" height="18" rx="4" />
      <circle cx="31" cy="25" r="5.6" />
      <circle cx="31" cy="25" r="2" />
      <path d="M10.5 21.5h8M10.5 25.5h6M14 16v-3h8v3M12 34l-2.5 5M36 34l2.5 5" />
    </>
  ),
};

/** One of the logo's stamp motifs as a line icon in currentColor. */
export function StampIcon({ kind, size = 48, className }: StampIconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {GLYPHS[kind]}
    </svg>
  );
}
