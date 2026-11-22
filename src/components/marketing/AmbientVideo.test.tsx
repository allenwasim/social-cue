import { render } from '@testing-library/react';
import { AmbientVideo } from './AmbientVideo';
import type { VenueClip } from '@/assets/videos';

const clip: VenueClip = {
  mp4: '/clip.mp4',
  poster: '/poster.webp',
  width: 720,
  height: 540,
  alt: 'Ambience clip',
};

type ObserverCallback = (entries: Partial<IntersectionObserverEntry>[]) => void;

let observerCallback: ObserverCallback | null = null;
const play = vi.fn(() => Promise.resolve());
const pause = vi.fn();

beforeEach(() => {
  observerCallback = null;
  play.mockClear();
  pause.mockClear();
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause);
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: ObserverCallback) {
        observerCallback = callback;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    },
  );
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function stubMotionPreference(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce, media: query }));
}

test('renders a muted looping video that shows its poster until it plays', () => {
  stubMotionPreference(false);
  const { container } = render(<AmbientVideo clip={clip} />);
  const video = container.querySelector('video');
  expect(video).not.toBeNull();
  expect(video).toHaveAttribute('src', '/clip.mp4');
  expect(video).toHaveAttribute('poster', '/poster.webp');
  expect(video).toHaveAttribute('loop');
  expect(video).toHaveAttribute('playsinline');
  expect(video).not.toHaveAttribute('autoplay');
  expect(video?.muted).toBe(true);
});

test('plays while on screen and pauses when scrolled away', () => {
  stubMotionPreference(false);
  render(<AmbientVideo clip={clip} />);
  observerCallback?.([{ isIntersecting: true }]);
  expect(play).toHaveBeenCalledTimes(1);
  observerCallback?.([{ isIntersecting: false }]);
  expect(pause).toHaveBeenCalledTimes(1);
});

test('never plays for visitors who prefer reduced motion', () => {
  stubMotionPreference(true);
  render(<AmbientVideo clip={clip} />);
  expect(observerCallback).toBeNull();
  expect(play).not.toHaveBeenCalled();
});
