import { useEffect, useState, type FocusEvent } from 'react';
import clsx from 'clsx';
import type { VenuePhoto } from '@/assets/photos';
import { prefersReducedMotion } from '@/lib/motion';
import { Photo } from './Photo';
import styles from './PhotoCarousel.module.css';

const ADVANCE_MS = 5000;

interface PhotoCarouselProps {
  photos: readonly VenuePhoto[];
  /** Accessible name of the carousel region. */
  label: string;
  /** Text set around the disc like a postmark. */
  ringText: string;
  className?: string | undefined;
}

/**
 * Venue photos in a round frame ringed like a postmark that slowly turns. It
 * advances on its own only for visitors fine with motion, holds (ring and
 * all) while hovered or focused, and stops for good once someone picks a
 * photo. Photos load as they come up rather than all at once.
 */
export function PhotoCarousel({ photos, label, ringText, className }: PhotoCarouselProps) {
  const count = photos.length;
  const [active, setActive] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const [held, setHeld] = useState(false);
  const [loaded, setLoaded] = useState<ReadonlySet<number>>(() => new Set([0, 1 % count]));

  useEffect(() => {
    if (!prefersReducedMotion()) setAutoplay(true);
  }, []);

  useEffect(() => {
    setLoaded((prev) => {
      const next = (active + 1) % count;
      if (prev.has(active) && prev.has(next)) return prev;
      return new Set([...prev, active, next]);
    });
  }, [active, count]);

  useEffect(() => {
    if (!autoplay || held || count < 2) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % count), ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [autoplay, held, count]);

  const show = (index: number) => {
    setActive(index);
    setAutoplay(false);
  };

  const release = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setHeld(false);
  };

  return (
    <div
      className={clsx(styles.carousel, className)}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={release}
    >
      <div className={styles.disc}>
        <svg className={styles.ring} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
          <defs>
            <path id="postmark-ring" d="M100 100m-91 0a91 91 0 1 1 182 0a91 91 0 1 1-182 0" />
          </defs>
          <circle className={styles.ringLine} cx="100" cy="100" r="83.5" />
          <text className={styles.ringText}>
            <textPath href="#postmark-ring" textLength="566" lengthAdjust="spacing">
              {ringText}
            </textPath>
          </text>
        </svg>
        <div className={styles.window} aria-live={autoplay ? 'off' : 'polite'}>
          {photos.map((photo, index) => (
            <div
              key={photo.webp}
              className={clsx(styles.slide, index === active && styles.active)}
              role="group"
              aria-roledescription="slide"
              aria-label={`${index + 1} of ${count}`}
              aria-hidden={index !== active}
            >
              {loaded.has(index) ? (
                <Photo
                  photo={photo}
                  className={styles.photo}
                  sizes="(min-width: 900px) 540px, 80vw"
                />
              ) : null}
            </div>
          ))}
        </div>
      </div>

      <div className={styles.dots}>
        {photos.map((photo, index) => (
          <button
            key={photo.webp}
            type="button"
            className={clsx(styles.dot, index === active && styles.dotActive)}
            aria-label={`Show photo ${index + 1} of ${count}`}
            aria-current={index === active ? 'true' : undefined}
            onClick={() => show(index)}
          />
        ))}
      </div>
    </div>
  );
}
