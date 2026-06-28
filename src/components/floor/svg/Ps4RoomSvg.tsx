interface Ps4SvgProps {
  className?: string | undefined;
  occupied?: boolean;
  orientation?: 'vertical' | 'horizontal';
}

export function Ps4RoomSvg({ className, occupied = false, orientation = 'vertical' }: Ps4SvgProps) {
  const wall = occupied
    ? 'var(--color-controller-purple)'
    : 'color-mix(in srgb, var(--color-controller-purple) 30%, var(--color-paper))';

  if (orientation === 'horizontal') {
    return (
      <svg
        viewBox="0 0 300 100"
        preserveAspectRatio="xMidYMid meet"
        className={className}
        aria-hidden="true"
      >
        <rect x={3} y={3} width={294} height={94} rx={10} fill={wall} />

        <rect x={14} y={20} width={70} height={60} rx={4} fill="#1b1a24" />
        <rect x={20} y={26} width={58} height={48} rx={2} fill="#0d0c12" />
        <circle cx={49} cy={50} r={4.5} fill="var(--color-stamp-yellow)" opacity={0.85} />

        <rect
          x={104}
          y={30}
          width={88}
          height={40}
          rx={6}
          fill="color-mix(in srgb, #1b1a24 70%, transparent)"
        />
        <circle cx={120} cy={50} r={4.5} fill="var(--color-stamp-red)" />
        <circle cx={134} cy={46} r={3.5} fill="var(--color-felt-green)" />
        <circle cx={146} cy={50} r={3.5} fill="var(--color-stamp-yellow)" />
        <circle cx={176} cy={50} r={3.5} fill="var(--color-controller-purple)" />

        <rect
          x={210}
          y={22}
          width={76}
          height={26}
          rx={6}
          fill="color-mix(in srgb, var(--color-paper) 25%, var(--color-controller-purple))"
        />
        <circle cx={220} cy={35} r={3.4} fill="var(--color-paper)" />
        <circle cx={276} cy={35} r={3.4} fill="var(--color-paper)" />

        <rect
          x={210}
          y={56}
          width={76}
          height={26}
          rx={6}
          fill="color-mix(in srgb, var(--color-paper) 25%, var(--color-controller-purple))"
        />
        <circle cx={220} cy={69} r={3.4} fill="var(--color-paper)" />
        <circle cx={276} cy={69} r={3.4} fill="var(--color-paper)" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 100 300"
      preserveAspectRatio="xMidYMid meet"
      className={className}
      aria-hidden="true"
    >
      <rect x={3} y={3} width={94} height={294} rx={10} fill={wall} />

      <rect x={12} y={16} width={76} height={54} rx={4} fill="#1b1a24" />
      <rect x={18} y={22} width={64} height={42} rx={2} fill="#0d0c12" />
      <circle cx={50} cy={43} r={4.5} fill="var(--color-stamp-yellow)" opacity={0.85} />

      <rect
        x={12}
        y={94}
        width={76}
        height={46}
        rx={6}
        fill="color-mix(in srgb, #1b1a24 70%, transparent)"
      />
      <circle cx={26} cy={117} r={4.5} fill="var(--color-stamp-red)" />
      <circle cx={40} cy={113} r={3.5} fill="var(--color-felt-green)" />
      <circle cx={52} cy={117} r={3.5} fill="var(--color-stamp-yellow)" />
      <circle cx={74} cy={117} r={3.5} fill="var(--color-controller-purple)" />

      <rect
        x={14}
        y={160}
        width={72}
        height={28}
        rx={6}
        fill="color-mix(in srgb, var(--color-paper) 25%, var(--color-controller-purple))"
      />
      <circle cx={24} cy={174} r={3.4} fill="var(--color-paper)" />
      <circle cx={76} cy={174} r={3.4} fill="var(--color-paper)" />

      <rect
        x={14}
        y={204}
        width={72}
        height={28}
        rx={6}
        fill="color-mix(in srgb, var(--color-paper) 25%, var(--color-controller-purple))"
      />
      <circle cx={24} cy={218} r={3.4} fill="var(--color-paper)" />
      <circle cx={76} cy={218} r={3.4} fill="var(--color-paper)" />

      <rect
        x={18}
        y={250}
        width={64}
        height={32}
        rx={4}
        fill="color-mix(in srgb, var(--color-paper) 35%, var(--color-controller-purple))"
      />
      <circle cx={32} cy={266} r={3} fill="var(--color-stamp-yellow)" opacity={0.7} />
      <circle cx={50} cy={266} r={3} fill="var(--color-stamp-red)" opacity={0.7} />
      <circle cx={68} cy={266} r={3} fill="var(--color-felt-green)" opacity={0.7} />
    </svg>
  );
}
