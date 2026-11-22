import { fireEvent, render, screen } from '@testing-library/react';
import { CardCarousel } from './CardCarousel';

const scrollTo = vi.fn();

beforeEach(() => {
  scrollTo.mockClear();
  // jsdom has no layout or element scrolling: slides sit 300px apart and
  // scrollTo is recorded rather than performed.
  vi.spyOn(HTMLElement.prototype, 'offsetLeft', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    const index = Array.prototype.indexOf.call(this.parentElement?.children ?? [], this);
    return index * 300;
  });
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: scrollTo });
});

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollTo');
});

function renderCarousel() {
  return render(
    <CardCarousel label="Reviews">
      <p>First</p>
      <p>Second</p>
      <p>Third</p>
    </CardCarousel>,
  );
}

test('wraps each card as a labelled slide in a carousel region', () => {
  renderCarousel();
  expect(screen.getByRole('region', { name: 'Reviews' })).toHaveAttribute(
    'aria-roledescription',
    'carousel',
  );
  expect(screen.getByRole('group', { name: '2 of 3' })).toHaveTextContent('Second');
});

test('without layout measurement there is one stop per card', () => {
  renderCarousel();
  expect(screen.getAllByRole('button', { name: /^Show / })).toHaveLength(3);
});

test('a dot scrolls its card into place and becomes current', () => {
  renderCarousel();
  fireEvent.click(screen.getByRole('button', { name: 'Show 3 of 3' }));
  expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ left: 600 }));
  expect(screen.getByRole('button', { name: 'Show 3 of 3' })).toHaveAttribute(
    'aria-current',
    'true',
  );
});

test('the arrows step one card at a time and wrap around the ends', () => {
  renderCarousel();
  fireEvent.click(screen.getByRole('button', { name: 'Next' }));
  expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ left: 300 }));
  fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
  fireEvent.click(screen.getByRole('button', { name: 'Previous' }));
  expect(scrollTo).toHaveBeenLastCalledWith(expect.objectContaining({ left: 600 }));
});
