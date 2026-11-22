import { useEffect, useState } from 'react';

/**
 * The current time, re-read every `intervalMs`. It is null until the component
 * mounts, so markup rendered at build time (and the first client render that
 * hydrates it) never depends on the clock.
 */
export function useClock(intervalMs = 1000): Date | null {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);

  return now;
}
