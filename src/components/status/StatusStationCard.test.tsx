import { render, screen } from '@testing-library/react';
import { requireStation } from '@/lib/stations';
import { StatusStationCard } from './StatusStationCard';

test('renders the station label and availability', () => {
  render(<StatusStationCard station={requireStation('pool-1')} status="available" />);
  expect(screen.getByText('Pool 1')).toBeInTheDocument();
  expect(screen.getByText('Available')).toBeInTheDocument();
});

test('shows a live elapsed timer while occupied', () => {
  const sinceMs = Date.UTC(2026, 0, 1, 20, 0, 0);
  const nowMs = sinceMs + (1 * 3600 + 5 * 60 + 30) * 1000;
  render(
    <StatusStationCard
      station={requireStation('board-2')}
      status="occupied"
      sinceMs={sinceMs}
      nowMs={nowMs}
    />,
  );
  expect(screen.getByText(/Occupied · 1:05:30/)).toBeInTheDocument();
});

test('billing status renders without a timer', () => {
  render(<StatusStationCard station={requireStation('pool-3')} status="billing" />);
  expect(screen.getByText('Billing')).toBeInTheDocument();
});

test('full-board variant renders the merged board', () => {
  render(
    <StatusStationCard
      station={requireStation('board-large-full')}
      status="available"
      variant="full-board"
    />,
  );
  expect(screen.getByText('Board 1 (full)')).toBeInTheDocument();
});
