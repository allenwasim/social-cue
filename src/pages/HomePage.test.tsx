import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { HomePage } from './HomePage';

vi.mock('@/hooks/usePublicFloorStatus', () => ({
  usePublicFloorStatus: () => ({ status: null, loading: true, error: null }),
}));

beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

function renderAt(url: string) {
  return render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/home" element={<HomePage />} />
        <Route path="/shelf" element={<p>Games shelf page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

test('renders the home page sections without the games shelf', () => {
  renderAt('/home');
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/Good games/i);
  expect(screen.getByRole('heading', { name: /What our guests are saying/i })).toBeInTheDocument();
  expect(screen.queryByRole('searchbox', { name: 'Search games' })).toBeNull();
});

test('old #games bookmarks move on to the games shelf page', async () => {
  renderAt('/home#games');
  expect(await screen.findByText('Games shelf page')).toBeInTheDocument();
});
