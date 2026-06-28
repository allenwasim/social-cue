interface SvgProps {
  className?: string;
  occupied?: boolean;
}

export function BoardTableSvg({ className, occupied = false }: SvgProps) {
  const top = occupied
    ? 'var(--color-carrom-orange)'
    : 'color-mix(in srgb, var(--color-carrom-orange) 78%, var(--color-paper))';
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden="true"
    >
      <rect x={2} y={2} width={96} height={96} rx={8} fill="#7a4f30" />
      <rect x={8} y={8} width={84} height={84} rx={5} fill={top} />
      <circle
        cx={50}
        cy={50}
        r={22}
        fill="none"
        stroke="white"
        strokeOpacity={0.45}
        strokeWidth={1.2}
      />
      <circle cx={50} cy={50} r={3.5} fill="white" />
      {[
        [16, 16],
        [84, 16],
        [16, 84],
        [84, 84],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={4.5} fill="#2a1b0e" />
      ))}
      {[
        [50, 14, 2.4],
        [50, 86, 2.4],
        [14, 50, 2.4],
        [86, 50, 2.4],
      ].map(([cx, cy, r], i) => (
        <circle key={`s-${i}`} cx={cx} cy={cy} r={r} fill="white" opacity={0.35} />
      ))}
    </svg>
  );
}
