import type { VenueClip } from '@/assets/videos';

interface AmbientVideoProps {
  clip: VenueClip;
  className?: string | undefined;
}

/**
 * A short muted looping ambience clip. Visitors who prefer reduced motion
 * get the poster frame instead of a moving image.
 */
export function AmbientVideo({ clip, className }: AmbientVideoProps) {
  const reduceMotion =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (reduceMotion) {
    return (
      <img
        className={className}
        src={clip.poster}
        alt={clip.alt}
        width={clip.width}
        height={clip.height}
        loading="lazy"
        decoding="async"
      />
    );
  }
  return (
    <video
      className={className}
      src={clip.mp4}
      poster={clip.poster}
      width={clip.width}
      height={clip.height}
      autoPlay
      muted
      loop
      playsInline
      preload="metadata"
      disablePictureInPicture
      aria-label={clip.alt}
    />
  );
}
