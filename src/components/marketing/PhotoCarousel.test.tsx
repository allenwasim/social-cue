import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { VenuePhoto } from '@/assets/photos';
import { PhotoCarousel } from './PhotoCarousel';

function photo(name: string): VenuePhoto {
  return { webp: `/${name}.webp`, jpg: `/${name}.jpg`, width: 1200, height: 1600, alt: name };
}

const PHOTOS = [photo('one'), photo('two'), photo('three')];

function stubMotionPreference(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce, media: query }));
}

function renderCarousel() {
  return render(<PhotoCarousel photos={PHOTOS} label="Photos" ringText="Ring" />);
}

function activeSlideLabel(): string | null {
  return (
    screen
      .getAllByRole('group', { hidden: true })
      .find((slide) => slide.getAttribute('aria-hidden') === 'false')
      ?.getAttribute('aria-label') ?? null
  );
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('is a labelled carousel region with a dot per photo and no pause button', () => {
  stubMotionPreference(true);
  renderCarousel();
  expect(screen.getByRole('region', { name: 'Photos' })).toHaveAttribute(
    'aria-roledescription',
    'carousel',
  );
  expect(screen.getAllByRole('button')).toHaveLength(3);
  expect(screen.getByRole('button', { name: 'Show photo 1 of 3' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('advances on its own when motion is fine', () => {
  vi.useFakeTimers();
  stubMotionPreference(false);
  renderCarousel();
  expect(activeSlideLabel()).toBe('1 of 3');
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(activeSlideLabel()).toBe('2 of 3');
});

test('a dot shows its photo and stops the slideshow for good', async () => {
  stubMotionPreference(false);
  const user = userEvent.setup();
  renderCarousel();
  await user.click(screen.getByRole('button', { name: 'Show photo 3 of 3' }));
  expect(activeSlideLabel()).toBe('3 of 3');

  vi.useFakeTimers();
  act(() => {
    vi.advanceTimersByTime(20000);
  });
  expect(activeSlideLabel()).toBe('3 of 3');
});

test('stays put for visitors who prefer reduced motion', () => {
  vi.useFakeTimers();
  stubMotionPreference(true);
  renderCarousel();
  act(() => {
    vi.advanceTimersByTime(20000);
  });
  expect(activeSlideLabel()).toBe('1 of 3');
});

test('loads photos only as they come up', () => {
  stubMotionPreference(true);
  const { container } = renderCarousel();
  const sources = [...container.querySelectorAll('img')].map((img) => img.getAttribute('src'));
  expect(sources).toEqual(['/one.jpg', '/two.jpg']);
});
