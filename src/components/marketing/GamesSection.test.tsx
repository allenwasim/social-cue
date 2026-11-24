import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { Timestamp } from 'firebase/firestore';
import { GamesSection } from './GamesSection';
import type { Game } from '@/lib/schemas';

function makeGame(id: string, name: string): Game {
  return { id, name, createdAt: Timestamp.fromMillis(0), description: '', images: [], order: 0 };
}

function renderShelf(games: Game[]) {
  return render(
    <MemoryRouter>
      <GamesSection games={games} />
    </MemoryRouter>,
  );
}

test('links games to their article pages and Flip 7 to its scorer', () => {
  renderShelf([makeGame('catan', 'Catan')]);
  expect(screen.getByRole('link', { name: /Catan/ })).toHaveAttribute('href', '/games/catan');
  expect(screen.getByRole('link', { name: /Flip 7/ })).toHaveAttribute('href', '/play/flip7');
});

test('a game with a score calculator opens it instead of its article', () => {
  renderShelf([
    {
      ...makeGame('uno-doc', 'UNO'),
      scorer: {
        mode: 'rounds',
        winner: 'highest',
        target: 500,
        minPlayers: 2,
        maxPlayers: 10,
        categories: [],
        quickAdds: [],
        allowNegative: false,
      },
    },
  ]);
  expect(screen.getByRole('link', { name: /UNO/ })).toHaveAttribute('href', '/play/uno-doc');
  expect(screen.getByRole('link', { name: /UNO/ })).toHaveTextContent('Tap to play');
});

test('shows the built-in Flip 7 even when the shelf is otherwise empty', () => {
  renderShelf([]);
  expect(screen.getByRole('link', { name: /Flip 7/ })).toBeInTheDocument();
});

test('search filters the shelf by name', async () => {
  const user = userEvent.setup();
  renderShelf([makeGame('catan', 'Catan'), makeGame('uno', 'UNO')]);
  await user.type(screen.getByRole('searchbox', { name: 'Search games' }), 'uno');
  expect(screen.getByRole('link', { name: /UNO/ })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: /Catan/ })).not.toBeInTheDocument();
});

test('search with no matches explains itself', async () => {
  const user = userEvent.setup();
  renderShelf([makeGame('catan', 'Catan')]);
  await user.type(screen.getByRole('searchbox', { name: 'Search games' }), 'zzz');
  expect(screen.getByText(/No games match/)).toBeInTheDocument();
});
