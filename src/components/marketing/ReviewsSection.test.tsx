import { render, screen, within } from '@testing-library/react';
import { GUEST_REVIEWS } from '@/lib/reviews';
import { VENUE_MAPS_URL } from '@/lib/venue';
import { ReviewsSection } from './ReviewsSection';

test('shows every review with its guest and quote', () => {
  render(<ReviewsSection />);
  for (const review of GUEST_REVIEWS) {
    const card = screen.getByText(review.name).closest('figure')!;
    expect(within(card).getByText(`“${review.quote}”`)).toBeInTheDocument();
    expect(within(card).getByRole('img', { name: 'Rated 5 out of 5' })).toBeInTheDocument();
  }
});

test('each card links to the reviews on Google', () => {
  render(<ReviewsSection />);
  const links = screen.getAllByRole('link', { name: 'On Google' });
  expect(links).toHaveLength(GUEST_REVIEWS.length);
  for (const link of links) expect(link).toHaveAttribute('href', VENUE_MAPS_URL);
});

test('ratings are out of five and trims use a typographic ellipsis', () => {
  for (const review of GUEST_REVIEWS) {
    expect(review.rating).toBeGreaterThanOrEqual(1);
    expect(review.rating).toBeLessThanOrEqual(5);
    expect(review.quote).not.toMatch(/\.\.\./);
  }
});
