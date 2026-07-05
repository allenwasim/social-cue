import { Timestamp } from 'firebase/firestore';
import { buildShelf, hasCalculator, plainSnippet } from './gamesShelf';
import type { Game } from './schemas';

function makeGame(id: string, name: string, calculator?: 'flip7'): Game {
  return {
    id,
    name,
    createdAt: Timestamp.fromMillis(0),
    description: '',
    images: [],
    order: 0,
    ...(calculator ? { calculator } : {}),
  };
}

test('injects the built-in Flip 7 when no admin record has a calculator', () => {
  const shelf = buildShelf([makeGame('catan', 'Catan')]);
  expect(shelf.map((g) => g.id)).toEqual(['builtin-flip7', 'catan']);
});

test('keeps the admin Flip 7 record instead of the built-in fallback', () => {
  const shelf = buildShelf([makeGame('flip7', 'Flip 7', 'flip7'), makeGame('catan', 'Catan')]);
  expect(shelf.map((g) => g.id)).toEqual(['flip7', 'catan']);
});

test('recognises Flip 7 by name as well as by calculator flag', () => {
  expect(hasCalculator(makeGame('x', 'flip 7'))).toBe(true);
  expect(hasCalculator(makeGame('y', 'Catan'))).toBe(false);
});

test('plainSnippet strips image tokens, list markers and markup', () => {
  expect(plainSnippet('# Setup\n- Take **7** cards\n[image:abc] Then _play_.')).toBe(
    'Setup Take 7 cards Then play.',
  );
});
