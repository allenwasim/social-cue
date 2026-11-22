import { ART } from './palette';
import { TRANSPOSE } from './transpose';

/** Pip positions on a unit die face, for each value. */
const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  2: [
    [0.28, 0.28],
    [0.72, 0.72],
  ],
  3: [
    [0.26, 0.26],
    [0.5, 0.5],
    [0.74, 0.74],
  ],
  5: [
    [0.26, 0.26],
    [0.74, 0.26],
    [0.5, 0.5],
    [0.26, 0.74],
    [0.74, 0.74],
  ],
};

/** A die from the logo's dice stamp: paper face, charcoal pips, tilted. */
function Die({
  x,
  y,
  size,
  value,
  tilt,
}: {
  x: number;
  y: number;
  size: number;
  value: 2 | 3 | 5;
  tilt: number;
}) {
  return (
    <g transform={`rotate(${tilt} ${x + size / 2} ${y + size / 2})`}>
      <rect
        x={x}
        y={y}
        width={size}
        height={size}
        rx={size * 0.2}
        fill={ART.paper}
        stroke={ART.maroonDeep}
        strokeWidth={0.8}
      />
      {PIPS[value]!.map(([px, py]) => (
        <circle
          key={`${px}-${py}`}
          cx={x + px * size}
          cy={y + py * size}
          r={size * 0.09}
          fill={ART.charcoal}
        />
      ))}
    </g>
  );
}

/** A square game board with a printed track; tokens on it while a game is on. */
function GameBoard({
  x,
  y,
  size,
  inPlay,
}: {
  x: number;
  y: number;
  size: number;
  inPlay: boolean;
}) {
  const inset = size * 0.12;
  const corner = size * 0.14;
  const track = size - inset * 2;
  return (
    <g>
      <rect x={x} y={y} width={size} height={size} rx={3} fill={ART.teal} />
      <rect
        x={x + inset}
        y={y + inset}
        width={track}
        height={track}
        fill="none"
        stroke={ART.paper}
        strokeOpacity={0.6}
        strokeWidth={1.6}
      />
      {[
        [x + inset - corner / 2, y + inset - corner / 2],
        [x + size - inset - corner / 2, y + inset - corner / 2],
        [x + inset - corner / 2, y + size - inset - corner / 2],
        [x + size - inset - corner / 2, y + size - inset - corner / 2],
      ].map(([cx, cy]) => (
        <rect
          key={`${cx}-${cy}`}
          x={cx}
          y={cy}
          width={corner}
          height={corner}
          fill={ART.paper}
          opacity={0.6}
        />
      ))}
      {inPlay ? (
        <>
          <circle cx={x + inset + track * 0.3} cy={y + inset} r={size * 0.07} fill={ART.marigold} />
          <circle
            cx={x + inset + track}
            cy={y + inset + track * 0.45}
            r={size * 0.07}
            fill={ART.crimson}
          />
          <circle cx={x + inset} cy={y + inset + track * 0.7} r={size * 0.07} fill={ART.paper} />
        </>
      ) : null}
    </g>
  );
}

/** A playing card from the logo's cards stamp; the front one carries a heart. */
function Card({
  cx,
  base,
  tilt,
  heart,
}: {
  cx: number;
  base: number;
  tilt: number;
  heart?: boolean;
}) {
  const width = 20;
  const height = 30;
  return (
    <g transform={`rotate(${tilt} ${cx} ${base})`}>
      <rect
        x={cx - width / 2}
        y={base - height}
        width={width}
        height={height}
        rx={2.5}
        fill={ART.paper}
        stroke={ART.maroonDeep}
        strokeWidth={0.8}
      />
      {heart ? (
        <path
          d={`M${cx} ${base - 9}c-4.6-3-5.6-5.8-4-7.6 1.3-1.4 3.2-.9 4 .6.8-1.5 2.7-2 4-.6 1.6 1.8.6 4.6-4 7.6z`}
          fill={ART.crimson}
        />
      ) : null}
    </g>
  );
}

function Tabletop({ width, height }: { width: number; height: number }) {
  return (
    <>
      <rect x={2} y={2} width={width - 4} height={height - 4} rx={10} fill={ART.maroonDeep} />
      <rect x={7} y={7} width={width - 14} height={height - 14} rx={7} fill={ART.wood} />
    </>
  );
}

interface BoardTableArtProps {
  inPlay: boolean;
  /** Square for square-ish cells; wide lays the board and dice side by side. */
  orientation: 'square' | 'wide';
  className?: string | undefined;
}

/** A board-game table from above: wood, a game board and the logo's dice. */
export function BoardTableArt({ inPlay, orientation, className }: BoardTableArtProps) {
  const wide = orientation === 'wide';
  return (
    <svg
      className={className}
      viewBox={wide ? '0 0 200 100' : '0 0 100 100'}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      {wide ? (
        <>
          <Tabletop width={200} height={100} />
          <GameBoard x={22} y={15} size={70} inPlay={inPlay} />
          <Die x={116} y={24} size={26} value={5} tilt={12} />
          <Die x={150} y={52} size={22} value={3} tilt={-14} />
        </>
      ) : (
        <>
          <Tabletop width={100} height={100} />
          <GameBoard x={15} y={15} size={52} inPlay={inPlay} />
          <Die x={58} y={58} size={20} value={5} tilt={12} />
          <Die x={68} y={34} size={15} value={3} tilt={-14} />
        </>
      )}
    </svg>
  );
}

interface LongBoardTableArtProps {
  inPlay: boolean;
  orientation: 'tall' | 'wide';
  className?: string | undefined;
}

/** The big table played as one: game board at one end, cards and dice at the other. */
export function LongBoardTableArt({ inPlay, orientation, className }: LongBoardTableArtProps) {
  const wide = orientation === 'wide';
  return (
    <svg
      className={className}
      viewBox={wide ? '0 0 200 100' : '0 0 100 200'}
      preserveAspectRatio="xMidYMid meet"
      aria-hidden="true"
      focusable="false"
    >
      <g transform={wide ? TRANSPOSE : undefined}>
        <Tabletop width={100} height={200} />
        <GameBoard x={20} y={18} size={60} inPlay={inPlay} />
        <Card cx={44} base={168} tilt={-16} />
        <Card cx={50} base={166} tilt={0} />
        <Card cx={56} base={168} tilt={16} heart />
        <Die x={18} y={150} size={15} value={2} tilt={-12} />
        <Die x={68} y={150} size={15} value={5} tilt={14} />
      </g>
    </svg>
  );
}
