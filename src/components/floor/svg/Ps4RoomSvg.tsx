interface Ps4SvgProps {
  className?: string | undefined;
  occupied?: boolean;
  orientation?: 'vertical' | 'horizontal';
}

/** Console and controller plastic — white hardware whatever the app theme. */
const SHELL = '#f2efe8';
/** Bezels, trim and controller details. */
const INK = '#1b1a24';
/** A switched-off screen. */
const GLASS = '#0d0c12';
/** The console's light strips while it's running. */
const CONSOLE_LIGHT = '#8fd3ff';

/**
 * The private room: a screen over a soundbar, the console and two
 * controllers. The wide card shows it as seen from the sofa; the tall card
 * lays it out as on the floor plan. While a session runs the screen is lit
 * with a match and the room is full; when the room is free the screen is
 * dark, on standby.
 */
export function Ps4RoomSvg({ className, occupied = false, orientation = 'vertical' }: Ps4SvgProps) {
  const wall = occupied
    ? 'var(--color-controller-purple)'
    : 'color-mix(in srgb, var(--color-controller-purple) 30%, var(--color-paper))';
  const floor = occupied
    ? 'color-mix(in srgb, var(--color-controller-purple) 65%, black)'
    : 'color-mix(in srgb, var(--color-controller-purple) 50%, var(--color-paper))';
  const cabinet = 'color-mix(in srgb, #5a3d2a 85%, black)';

  if (orientation === 'horizontal') {
    return (
      <svg
        viewBox="0 0 300 100"
        preserveAspectRatio="xMidYMid meet"
        className={className}
        aria-hidden="true"
      >
        <rect x={3} y={3} width={294} height={94} rx={10} fill={wall} />
        <path d="M3 84 H297 V87 A10 10 0 0 1 287 97 H13 A10 10 0 0 1 3 87 Z" fill={floor} />
        {occupied ? <ellipse cx={150} cy={38} rx={88} ry={40} fill="#fff" opacity={0.16} /> : null}

        <Screen x={95} y={7} width={110} height={62} on={occupied} />
        <rect x={122} y={72} width={56} height={4} rx={2} fill={INK} />

        <rect x={24} y={78} width={252} height={7} rx={2} fill={cabinet} />
        <Controller x={30} y={60} />
        <Controller x={62} y={60} />
        <Console x={238} y={28} on={occupied} />
      </svg>
    );
  }

  // The tall card is the room as it sits on the floor plan: the screen is on
  // the service-point wall (the bottom of the plan), the sofa on the far wall
  // facing it, controllers on the coffee table between them. The screen keeps
  // its face to the reader so it still reads as a TV.
  return (
    <svg
      viewBox="0 0 100 300"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden="true"
    >
      <rect x={3} y={3} width={94} height={294} rx={10} fill={wall} />
      {occupied ? <ellipse cx={50} cy={182} rx={46} ry={72} fill="#fff" opacity={0.14} /> : null}

      <g fill="color-mix(in srgb, var(--color-controller-purple) 45%, #1b1a24)">
        <rect x={12} y={12} width={76} height={11} rx={4} />
        <rect x={12} y={12} width={11} height={42} rx={4} />
        <rect x={77} y={12} width={11} height={42} rx={4} />
      </g>
      <g fill="color-mix(in srgb, var(--color-controller-purple) 60%, #1b1a24)">
        <rect x={24} y={23} width={25.5} height={30} rx={3} />
        <rect x={50.5} y={23} width={25.5} height={30} rx={3} />
      </g>
      {occupied ? (
        <>
          <Viewer cx={36.75} shirt="var(--color-stamp-yellow)" />
          <Viewer cx={63.25} shirt="var(--color-stamp-red)" />
        </>
      ) : null}

      <rect x={24} y={104} width={52} height={28} rx={4} fill={cabinet} />
      <Controller x={26.5} y={111} scale={0.75} />
      <Controller x={50.5} y={111} scale={0.75} />

      <Screen x={8} y={186} width={84} height={48} on={occupied} />
      <rect x={28} y={238} width={44} height={4} rx={2} fill={INK} />
      <rect x={10} y={254} width={80} height={8} rx={2} fill={cabinet} />
      <FlatConsole x={52} y={246} on={occupied} />
    </svg>
  );
}

interface BoxProps {
  x: number;
  y: number;
  width: number;
  height: number;
}

function Screen({ x, y, width, height, on }: BoxProps & { on: boolean }) {
  const inset = 3;
  const glass = {
    x: x + inset,
    y: y + inset,
    width: width - inset * 2,
    height: height - inset * 2,
  };
  return (
    <g>
      <rect x={x} y={y} width={width} height={height} rx={3} fill={INK} />
      {on ? (
        <Pitch {...glass} />
      ) : (
        <>
          <rect {...glass} rx={1.5} fill={GLASS} />
          <path
            d={`M${glass.x} ${glass.y} H${glass.x + glass.width * 0.45} L${glass.x + glass.width * 0.25} ${glass.y + glass.height} H${glass.x} Z`}
            fill="#fff"
            opacity={0.06}
          />
          <circle cx={x + width - 6} cy={y + height - 1.5} r={0.9} fill="var(--color-stamp-red)" />
        </>
      )}
    </g>
  );
}

/** A match on screen: striped pitch, markings, two teams and the score bug. */
function Pitch({ x, y, width: w, height: h }: BoxProps) {
  const stripe = w / 8;
  const cx = x + w / 2;
  const cy = y + h / 2;
  const box = { width: w * 0.12, height: h * 0.5 };
  const player = h * 0.035;
  const at = (fx: number, fy: number) => ({ cx: x + w * fx, cy: y + h * fy });
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={1.5} fill="var(--color-felt-green)" />
      {[1, 3, 5, 7].map((i) => (
        <rect
          key={i}
          x={x + i * stripe}
          y={y}
          width={stripe}
          height={h}
          fill="#fff"
          opacity={0.06}
        />
      ))}
      <g fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={0.6}>
        <rect x={x + 3} y={y + 3} width={w - 6} height={h - 6} />
        <line x1={cx} y1={y + 3} x2={cx} y2={y + h - 3} />
        <circle cx={cx} cy={cy} r={h * 0.16} />
        <rect x={x + 3} y={cy - box.height / 2} width={box.width} height={box.height} />
        <rect
          x={x + w - 3 - box.width}
          y={cy - box.height / 2}
          width={box.width}
          height={box.height}
        />
      </g>
      <g fill="var(--color-stamp-red)">
        {[
          [0.3, 0.35],
          [0.38, 0.62],
          [0.22, 0.55],
          [0.45, 0.42],
        ].map(([fx, fy]) => (
          <circle key={`${fx}-${fy}`} {...at(fx!, fy!)} r={player} />
        ))}
      </g>
      <g fill="var(--color-stamp-yellow)">
        {[
          [0.58, 0.38],
          [0.66, 0.66],
          [0.74, 0.3],
          [0.55, 0.58],
        ].map(([fx, fy]) => (
          <circle key={`${fx}-${fy}`} {...at(fx!, fy!)} r={player} />
        ))}
      </g>
      <circle {...at(0.5, 0.47)} r={player * 0.7} fill="#fff" />
      <rect x={x + 5} y={y + 5} width={w * 0.2} height={h * 0.08} rx={0.6} fill={INK} />
      <rect
        x={x + 6}
        y={y + 5 + h * 0.02}
        width={w * 0.03}
        height={h * 0.04}
        fill="var(--color-stamp-red)"
      />
      <rect
        x={x + 5 + w * 0.2 - 1 - w * 0.03}
        y={y + 5 + h * 0.02}
        width={w * 0.03}
        height={h * 0.04}
        fill="var(--color-stamp-yellow)"
      />
    </g>
  );
}

/** An upright console, 20 × 50: white side shells around a dark core. */
function Console({ x, y, on }: { x: number; y: number; on: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M1 50 L0 7 Q0 0 7 1 L8.5 1.5 V50 Z" fill={SHELL} />
      <path d="M19 50 L20 7 Q20 0 13 1 L11.5 1.5 V50 Z" fill={SHELL} />
      <rect x={8.5} y={3} width={3} height={47} fill={INK} />
      {on ? (
        <g stroke={CONSOLE_LIGHT} strokeWidth={0.8}>
          <line x1={8.9} y1={6} x2={8.9} y2={47} />
          <line x1={11.1} y1={6} x2={11.1} y2={47} />
        </g>
      ) : null}
      <rect x={-1} y={49} width={22} height={2} rx={1} fill={INK} />
    </g>
  );
}

/** The console lying flat on the media unit, 34 × 8. */
function FlatConsole({ x, y, on }: { x: number; y: number; on: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={34} height={8} rx={3} fill={SHELL} />
      <rect y={3} width={34} height={2} fill={INK} />
      {on ? (
        <line x1={2} y1={3.4} x2={32} y2={3.4} stroke={CONSOLE_LIGHT} strokeWidth={0.8} />
      ) : null}
    </g>
  );
}

/** Someone on the sofa seen from above, facing the screen: shoulders and hair. */
function Viewer({ cx, shirt }: { cx: number; shirt: string }) {
  return (
    <g>
      <ellipse cx={cx} cy={34} rx={10} ry={5.5} fill={shirt} />
      <circle cx={cx} cy={36.5} r={5} fill="#1b1a24" />
    </g>
  );
}

/** A gamepad, 30 × 18 before scaling. */
function Controller({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path
        d="M6 2 Q15 0 24 2 Q28.5 3 29.3 8.5 L30 15 Q30.3 18 27.4 18 Q25.6 18 24.2 15.6 L21.6 12.2 H8.4 L5.8 15.6 Q4.4 18 2.6 18 Q-0.3 18 0 15 L0.7 8.5 Q1.5 3 6 2 Z"
        fill={SHELL}
      />
      <rect x={11} y={3.4} width={8} height={4.6} rx={1} fill={INK} opacity={0.85} />
      <circle cx={10.4} cy={10} r={1.9} fill={INK} />
      <circle cx={19.6} cy={10} r={1.9} fill={INK} />
      <path d="M5 7.4 H9 M7 5.4 V9.4" stroke={INK} strokeWidth={1} />
      <g fill={INK}>
        <circle cx={23} cy={5.6} r={0.7} />
        <circle cx={23} cy={9.2} r={0.7} />
        <circle cx={21.2} cy={7.4} r={0.7} />
        <circle cx={24.8} cy={7.4} r={0.7} />
      </g>
    </g>
  );
}
