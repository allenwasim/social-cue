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

afterEach(() => {
  vi.unstubAllGlobals();
});

test('renders a muted looping video by default', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));
  const { container } = render(<AmbientVideo clip={clip} />);
  const video = container.querySelector('video');
  expect(video).not.toBeNull();
  expect(video).toHaveAttribute('src', '/clip.mp4');
  expect(video).toHaveAttribute('poster', '/poster.webp');
  expect(video).toHaveAttribute('loop');
  expect(video).toHaveAttribute('playsinline');
});

test('renders the poster image when the visitor prefers reduced motion', () => {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }));
  const { container } = render(<AmbientVideo clip={clip} />);
  expect(container.querySelector('video')).toBeNull();
  const img = container.querySelector('img');
  expect(img).toHaveAttribute('src', '/poster.webp');
  expect(img).toHaveAttribute('alt', 'Ambience clip');
});
