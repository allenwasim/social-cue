import { render, screen } from '@testing-library/react';
import {
  VENUE_ADDRESS,
  VENUE_CONTACT_DISPLAY,
  VENUE_CONTACT_TEL,
  VENUE_HOURS,
  VENUE_INSTAGRAM_HANDLE,
  VENUE_MAPS_URL,
} from '@/lib/venue';
import { VisitSection } from './VisitSection';

test('renders the address with a maps link', () => {
  render(<VisitSection />);
  expect(screen.getByText(VENUE_ADDRESS)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Get directions' })).toHaveAttribute(
    'href',
    VENUE_MAPS_URL,
  );
});

test('renders every opening-hours row', () => {
  render(<VisitSection />);
  for (const row of VENUE_HOURS) {
    expect(screen.getByText(row.days)).toBeInTheDocument();
    expect(screen.getByText(`${row.open} – ${row.close}`)).toBeInTheDocument();
  }
});

test('renders phone and Instagram contacts', () => {
  render(<VisitSection />);
  expect(screen.getByRole('link', { name: `Call ${VENUE_CONTACT_DISPLAY}` })).toHaveAttribute(
    'href',
    VENUE_CONTACT_TEL,
  );
  expect(screen.getByRole('link', { name: `@${VENUE_INSTAGRAM_HANDLE}` })).toBeInTheDocument();
});
