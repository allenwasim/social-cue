import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { Timestamp } from 'firebase/firestore';
import { GamesTeaserSection } from './GamesTeaserSection';
import type { Game } from '@/lib/schemas';

function makeGame(id: string, name: string): Game {
  return { id, name, createdAt: Timestamp.fromMillis(0), description: '', images: [], order: 0 };
}

function renderTeaser(games: Game[]) {
  return render(
    <MemoryRouter>
      <GamesTeaserSection games={games} />
    </MemoryRouter>,
  );
}

test('renders nothing when the shelf is empty', () => {
  const { container } = renderTeaser([]);
  expect(container).toBeEmptyDOMElement();
});

test('links each game to its article page', () => {
  renderTeaser([makeGame('catan', 'Catan'), makeGame('flip7', 'Flip 7')]);
  expect(screen.getByRole('link', { name: 'Catan' })).toHaveAttribute('href', '/games/catan');
  expect(screen.getByRole('link', { name: 'Flip 7' })).toHaveAttribute('href', '/games/flip7');
});

test('caps the teaser at four games and links to the full shelf', () => {
  const games = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) =>
    makeGame(id, `Game ${id.toUpperCase()}`),
  );
  renderTeaser(games);
  expect(screen.getAllByRole('link', { name: /^Game / })).toHaveLength(4);
  expect(screen.queryByText('Game E')).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Browse the whole shelf' })).toHaveAttribute(
    'href',
    '/status?tab=games',
  );
});
