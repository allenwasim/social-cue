import {
  Children,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import clsx from 'clsx';
import { prefersReducedMotion } from '@/lib/motion';
import styles from './CardCarousel.module.css';

interface CardCarouselProps {
  /** Accessible name of the carousel region. */
  label: string;
  /** One child per card. */
  children: ReactNode;
  /**
   * 'always' swipes at every width. 'phones' swipes on small screens and
   * lays every card out side by side from 960px up, without controls.
   */
  swipe?: 'always' | 'phones';
  className?: string | undefined;
}

function ArrowIcon({ direction }: { direction: 'left' | 'right' }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d={direction === 'left' ? 'M19 12H5m6-6-6 6 6 6' : 'M5 12h14m-6-6 6 6-6 6'}
        fill="none"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * A row of cards that scroll-snaps sideways, with arrow buttons and a dot
 * per stop underneath. Native scrolling does the work (swipe, trackpad,
 * keyboard focus); the controls only call scrollTo, so the dots follow
 * however the row was moved.
 *
 * When several cards fit on screen the row has fewer stops than cards, so
 * once mounted it measures how far it can scroll and shows one dot per
 * reachable stop (none when everything fits).
 */
export function CardCarousel({ label, children, swipe = 'always', className }: CardCarouselProps) {
  const cards = Children.toArray(children);
  const count = cards.length;
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [stops, setStops] = useState(count);

  const stepSize = useCallback((): number => {
    const slides = trackRef.current?.children;
    const first = slides?.[0] as HTMLElement | undefined;
    const second = slides?.[1] as HTMLElement | undefined;
    if (!first) return 0;
    return second ? second.offsetLeft - first.offsetLeft : first.offsetWidth;
  }, []);

  // jsdom and very old browsers have no ResizeObserver; they keep one stop per card.
  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      const step = stepSize();
      const maxScroll = track.scrollWidth - track.clientWidth;
      const reachable = step > 0 && maxScroll > 1 ? Math.ceil(maxScroll / step - 0.02) + 1 : 1;
      setStops(Math.min(count, reachable));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(track);
    return () => observer.disconnect();
  }, [count, stepSize]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    let frame = 0;
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const step = stepSize();
        if (step <= 0) return;
        const atEnd = track.scrollLeft >= track.scrollWidth - track.clientWidth - 2;
        setActive(atEnd ? stops - 1 : Math.min(stops - 1, Math.round(track.scrollLeft / step)));
      });
    };
    track.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      track.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [stops, stepSize]);

  const show = (index: number) => {
    const target = (index + stops) % stops;
    trackRef.current?.scrollTo({
      left: target * stepSize(),
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
    setActive(target);
  };

  return (
    <div
      className={clsx(styles.carousel, swipe === 'phones' && styles.phonesOnly, className)}
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      style={{ '--card-count': count } as CSSProperties}
    >
      <div ref={trackRef} className={styles.track}>
        {cards.map((card, index) => (
          <div
            key={index}
            className={styles.slide}
            role="group"
            aria-roledescription="slide"
            aria-label={`${index + 1} of ${count}`}
          >
            {card}
          </div>
        ))}
      </div>

      {stops > 1 ? (
        <div className={styles.controls}>
          <button
            type="button"
            className={styles.arrow}
            aria-label="Previous"
            onClick={() => show(active - 1)}
          >
            <ArrowIcon direction="left" />
          </button>
          <div className={styles.dots}>
            {Array.from({ length: stops }, (_, index) => (
              <button
                key={index}
                type="button"
                className={clsx(styles.dot, index === active && styles.dotActive)}
                aria-label={`Show ${index + 1} of ${stops}`}
                aria-current={index === active ? 'true' : undefined}
                onClick={() => show(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className={styles.arrow}
            aria-label="Next"
            onClick={() => show(active + 1)}
          >
            <ArrowIcon direction="right" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
