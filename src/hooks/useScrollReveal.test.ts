import { act, renderHook } from '@testing-library/react';
import { useScrollReveal } from './useScrollReveal';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('reveals immediately when IntersectionObserver is unavailable (jsdom default)', () => {
  const { result } = renderHook(() => useScrollReveal<HTMLDivElement>());
  expect(result.current.revealed).toBe(false);
  act(() => {
    result.current.ref(document.createElement('div'));
  });
  expect(result.current.revealed).toBe(true);
});

test('reveals immediately when the visitor prefers reduced motion', () => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }));
  const { result } = renderHook(() => useScrollReveal<HTMLDivElement>());
  act(() => {
    result.current.ref(document.createElement('div'));
  });
  expect(result.current.revealed).toBe(true);
});

test('reveals once the element intersects', () => {
  let intersect: ((entries: Partial<IntersectionObserverEntry>[]) => void) | undefined;
  const observed: Element[] = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (entries: Partial<IntersectionObserverEntry>[]) => void) {
        intersect = cb;
      }
      observe = (el: Element) => observed.push(el);
      unobserve = vi.fn();
      disconnect = vi.fn();
    },
  );
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query }));

  const { result } = renderHook(() => useScrollReveal<HTMLDivElement>());
  const el = document.createElement('div');
  act(() => {
    result.current.ref(el);
  });
  expect(result.current.revealed).toBe(false);
  expect(observed).toContain(el);

  act(() => {
    intersect?.([{ target: el, isIntersecting: true }]);
  });
  expect(result.current.revealed).toBe(true);
});
