interface PoolSvgProps {
  className?: string | undefined;
  occupied?: boolean;
  orientation?: 'vertical' | 'horizontal';
}

export function PoolTableSvg({
  className,
  occupied = false,
  orientation = 'vertical',
}: PoolSvgProps) {
  const felt = occupied
    ? 'var(--color-felt-green)'
    : 'color-mix(in srgb, var(--color-felt-green) 80%, black)';

  if (orientation === 'horizontal') {
    return (
      <svg
        viewBox="0 0 200 100"
        preserveAspectRatio="xMidYMid meet"
        className={className}
        aria-hidden="true"
      >
        <rect x={3} y={3} width={194} height={94} rx={12} fill="#5a3d2a" />
        <rect x={10} y={10} width={180} height={80} rx={7} fill={felt} />

        {[
          [14, 14],
          [100, 14],
          [186, 14],
          [14, 86],
          [100, 86],
          [186, 86],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={5} fill="#1c1610" />
        ))}

        <line
          x1={100}
          y1={20}
          x2={100}
          y2={80}
          stroke="white"
          strokeOpacity={0.2}
          strokeWidth={0.9}
          strokeDasharray="3 3"
        />

        <circle
          cx={50}
          cy={50}
          r={14}
          fill="none"
          stroke="white"
          strokeOpacity={0.22}
          strokeWidth={0.8}
        />

        <circle cx={50} cy={50} r={4.5} fill="white" />
        <circle cx={148} cy={42} r={4.5} fill="var(--color-stamp-yellow)" />
        <circle cx={152} cy={52} r={4.5} fill="var(--color-stamp-red)" />
        <circle cx={144} cy={58} r={4.5} fill="var(--color-controller-purple)" />
        <circle cx={158} cy={48} r={4.5} fill="var(--color-paper)" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 100 200"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden="true"
    >
      <rect x={3} y={3} width={94} height={194} rx={12} fill="#5a3d2a" />
      <rect x={10} y={10} width={80} height={180} rx={7} fill={felt} />

      {[
        [14, 14],
        [86, 14],
        [14, 100],
        [86, 100],
        [14, 186],
        [86, 186],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r={5} fill="#1c1610" />
      ))}

      <line
        x1={20}
        y1={100}
        x2={80}
        y2={100}
        stroke="white"
        strokeOpacity={0.2}
        strokeWidth={0.9}
        strokeDasharray="3 3"
      />

      <circle
        cx={50}
        cy={50}
        r={14}
        fill="none"
        stroke="white"
        strokeOpacity={0.22}
        strokeWidth={0.8}
      />

      <circle cx={50} cy={50} r={4.5} fill="white" />
      <circle cx={42} cy={148} r={4.5} fill="var(--color-stamp-yellow)" />
      <circle cx={52} cy={152} r={4.5} fill="var(--color-stamp-red)" />
      <circle cx={58} cy={144} r={4.5} fill="var(--color-controller-purple)" />
      <circle cx={48} cy={158} r={4.5} fill="var(--color-paper)" />
    </svg>
  );
}
