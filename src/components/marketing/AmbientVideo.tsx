import { useEffect, useRef } from 'react';
import type { VenueClip } from '@/assets/videos';
import { prefersReducedMotion } from '@/lib/motion';

interface AmbientVideoProps {
  clip: VenueClip;
  className?: string | undefined;
}

/**
 * A short muted looping ambience clip. It renders as its poster frame and
 * only plays while on screen; visitors who prefer reduced motion keep the
 * still. Playback starts from an effect rather than the autoplay attribute so
 * the build-time markup matches the first client render.
 */
export function AmbientVideo({ clip, className }: AmbientVideoProps) {
  const ref = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = ref.current;
    if (!video || prefersReducedMotion()) return;

    // Autoplay can still be refused (iOS low-power mode); the poster stays up.
    const play = () => void video.play().catch(() => undefined);

    if (typeof IntersectionObserver === 'undefined') {
      play();
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) play();
        else video.pause();
      },
      { threshold: 0.2 },
    );
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  return (
    <video
      ref={ref}
      className={className}
      src={clip.mp4}
      poster={clip.poster}
      width={clip.width}
      height={clip.height}
      muted
      loop
      playsInline
      preload="none"
      disablePictureInPicture
      aria-label={clip.alt}
    />
  );
}
