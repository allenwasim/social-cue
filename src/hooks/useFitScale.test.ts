import { act, renderHook } from '@testing-library/react';
import { fitScale, useFitScale } from './useFitScale';

afterEach(() => {
  vi.unstubAllGlobals();
});

/** jsdom does no layout, so each test element reports a fixed height. */
function withHeight(key: 'clientHeight' | 'offsetHeight', value: number, el?: HTMLElement) {
  const node = el ?? document.createElement('div');
  Object.defineProperty(node, key, { configurable: true, value });
  return node;
}

/** Stands in for ResizeObserver and hands back its callback. */
function stubResizeObserver() {
  const calls = { notify: undefined as (() => void) | undefined, disconnect: vi.fn() };
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(cb: () => void) {
        calls.notify = cb;
      }
      observe = vi.fn();
      unobserve = vi.fn();
      disconnect = calls.disconnect;
    },
  );
  return calls;
}

test('shrinks content that is taller than the space', () => {
  expect(fitScale(560, 880)).toBeCloseTo(0.636, 3);
});

test('never enlarges content that already fits', () => {
  expect(fitScale(900, 600)).toBe(1);
  expect(fitScale(600, 600)).toBe(1);
});

test('leaves the scale alone until there is something to measure', () => {
  expect(fitScale(0, 880)).toBe(1);
  expect(fitScale(560, 0)).toBe(1);
});

test('starts unscaled, so the first render matches the server', () => {
  const { result } = renderHook(() => useFitScale());
  expect(result.current.scale).toBe(1);
});

test('measures as soon as both elements attach, then follows resizes', () => {
  const observer = stubResizeObserver();
  const box = withHeight('clientHeight', 560);
  const content = withHeight('offsetHeight', 880);
  const { result } = renderHook(() => useFitScale());

  act(() => {
    result.current.contentRef(content);
    result.current.boxRef(box);
  });
  expect(result.current.scale).toBeCloseTo(0.636, 3);

  withHeight('clientHeight', 1000, box);
  act(() => observer.notify?.());
  expect(result.current.scale).toBe(1);
});

test('stops watching once an element goes away', () => {
  const observer = stubResizeObserver();
  const { result } = renderHook(() => useFitScale());
  act(() => {
    result.current.contentRef(withHeight('offsetHeight', 880));
    result.current.boxRef(withHeight('clientHeight', 560));
  });
  act(() => result.current.boxRef(null));
  expect(observer.disconnect).toHaveBeenCalled();
});
