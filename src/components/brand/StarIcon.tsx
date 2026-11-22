interface StarIconProps {
  size?: number;
  className?: string | undefined;
}

/** A five-point star in currentColor: review ratings and the closing band's separators. */
export function StarIcon({ size = 24, className }: StarIconProps) {
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"
        fill="currentColor"
      />
    </svg>
  );
}
