interface SplittableBoardSvgProps {
  className?: string | undefined;
  mode: 'split' | 'full';
  leftOccupied?: boolean;
  rightOccupied?: boolean;
  orientation?: 'vertical' | 'horizontal';
}

export function SplittableBoardSvg({
  className,
  mode,
  leftOccupied = false,
  rightOccupied = false,
  orientation = 'vertical',
}: SplittableBoardSvgProps) {
  if (mode === 'full') {
    const top =
      leftOccupied || rightOccupied
        ? 'var(--color-carrom-orange)'
        : 'color-mix(in srgb, var(--color-carrom-orange) 78%, var(--color-paper))';

    if (orientation === 'horizontal') {
      return (
        <svg
          viewBox="0 0 200 100"
          preserveAspectRatio="xMidYMid meet"
          className={className}
          aria-hidden="true"
        >
          <rect x={2} y={2} width={196} height={96} rx={9} fill="#7a4f30" />
          <rect x={8} y={8} width={184} height={84} rx={5} fill={top} />
          <circle
            cx={100}
            cy={50}
            r={26}
            fill="none"
            stroke="white"
            strokeOpacity={0.45}
            strokeWidth={1.4}
          />
          <circle cx={100} cy={50} r={5} fill="white" />
          {[
            [16, 16],
            [184, 16],
            [16, 84],
            [184, 84],
          ].map(([cx, cy], i) => (
            <circle key={i} cx={cx} cy={cy} r={5} fill="#2a1b0e" />
          ))}
          {[
            [100, 14],
            [100, 86],
            [14, 50],
            [186, 50],
          ].map(([cx, cy], i) => (
            <circle key={`s-${i}`} cx={cx} cy={cy} r={2.6} fill="white" opacity={0.35} />
          ))}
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
        <rect x={2} y={2} width={96} height={196} rx={9} fill="#7a4f30" />
        <rect x={8} y={8} width={84} height={184} rx={5} fill={top} />
        <circle
          cx={50}
          cy={100}
          r={30}
          fill="none"
          stroke="white"
          strokeOpacity={0.45}
          strokeWidth={1.4}
        />
        <circle cx={50} cy={100} r={5} fill="white" />
        {[
          [16, 16],
          [84, 16],
          [16, 184],
          [84, 184],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={5} fill="#2a1b0e" />
        ))}
        {[
          [50, 14],
          [50, 186],
          [14, 100],
          [86, 100],
        ].map(([cx, cy], i) => (
          <circle key={`s-${i}`} cx={cx} cy={cy} r={2.6} fill="white" opacity={0.35} />
        ))}
      </svg>
    );
  }

  const topA = leftOccupied
    ? 'var(--color-carrom-orange)'
    : 'color-mix(in srgb, var(--color-carrom-orange) 78%, var(--color-paper))';
  const topB = rightOccupied
    ? 'var(--color-carrom-orange)'
    : 'color-mix(in srgb, var(--color-carrom-orange) 78%, var(--color-paper))';
  return (
    <svg
      viewBox="0 0 100 200"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden="true"
    >
      <rect x={2} y={2} width={96} height={96} rx={8} fill="#7a4f30" />
      <rect x={8} y={8} width={84} height={84} rx={5} fill={topA} />
      <circle
        cx={50}
        cy={50}
        r={20}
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
        <circle key={`A-${i}`} cx={cx} cy={cy} r={4.5} fill="#2a1b0e" />
      ))}

      <rect x={2} y={102} width={96} height={96} rx={8} fill="#7a4f30" />
      <rect x={8} y={108} width={84} height={84} rx={5} fill={topB} />
      <circle
        cx={50}
        cy={150}
        r={20}
        fill="none"
        stroke="white"
        strokeOpacity={0.45}
        strokeWidth={1.2}
      />
      <circle cx={50} cy={150} r={3.5} fill="white" />
      {[
        [16, 116],
        [84, 116],
        [16, 184],
        [84, 184],
      ].map(([cx, cy], i) => (
        <circle key={`B-${i}`} cx={cx} cy={cy} r={4.5} fill="#2a1b0e" />
      ))}
    </svg>
  );
}
