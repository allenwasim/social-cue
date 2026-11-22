import { ART } from './palette';
import { TRANSPOSE } from './transpose';

interface Ball {
  x: number;
  y: number;
  fill: string;
}

const BALL_RADIUS = 4.6;

const POCKETS = [
  [14, 14],
  [86, 14],
  [14, 100],
  [86, 100],
  [14, 186],
  [86, 186],
] as const;

/** A fresh rack on the foot spot, cue ball behind the head string. */
const RACKED: readonly Ball[] = [
  { x: 50, y: 134, fill: ART.marigold },
  { x: 45.4, y: 142, fill: ART.crimson },
  { x: 54.6, y: 142, fill: ART.teal },
  { x: 40.8, y: 150, fill: ART.rust },
  { x: 50, y: 150, fill: ART.charcoal },
  { x: 59.2, y: 150, fill: ART.marigold },
  { x: 50, y: 52, fill: ART.paper },
];

/** Mid-frame: the balls spread across the cloth. */
const SPREAD: readonly Ball[] = [
  { x: 30, y: 72, fill: ART.marigold },
  { x: 66, y: 94, fill: ART.crimson },
  { x: 40, y: 130, fill: ART.teal },
  { x: 70, y: 152, fill: ART.rust },
  { x: 52, y: 114, fill: ART.charcoal },
  { x: 58, y: 60, fill: ART.paper },
];

/** The table drawn tall (100 × 200), as on the floor plan. */
function Table({ inPlay }: { inPlay: boolean }) {
  return (
    <>
      <rect x={3} y={3} width={94} height={194} rx={12} fill={ART.maroonDeep} />
      <rect x={10} y={10} width={80} height={180} rx={7} fill={ART.olive} />
      {POCKETS.map(([cx, cy]) => (
        <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={5.5} fill={ART.charcoal} />
      ))}
      <line
        x1={20}
        y1={100}
        x2={80}
        y2={100}
        stroke={ART.paper}
        strokeOpacity={0.28}
        strokeWidth={0.9}
        strokeDasharray="3 3"
      />
      <circle
        cx={50}
        cy={52}
        r={14}
        fill="none"
        stroke={ART.paper}
        strokeOpacity={0.28}
        strokeWidth={0.9}
      />
      {(inPlay ? SPREAD : RACKED).map((ball) => (
        <circle
          key={`${ball.x}-${ball.y}`}
          cx={ball.x}
          cy={ball.y}
          r={BALL_RADIUS}
          fill={ball.fill}
        />
      ))}
    </>
  );
}

interface PoolTableArtProps {
  /** Racked when free, mid-frame while a table is in use. */
  inPlay: boolean;
  orientation: 'tall' | 'wide';
  className?: string | undefined;
}

/** A pool table from above in brand colours: olive cloth, dark wood rails, stamp-coloured balls. */
export function PoolTableArt({ inPlay, orientation, className }: PoolTableArtProps) {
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
        <Table inPlay={inPlay} />
      </g>
    </svg>
  );
}
