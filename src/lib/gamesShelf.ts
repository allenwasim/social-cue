import { FLIP7_DESCRIPTION, FLIP7_NAME } from './flip7';
import type { Game } from './schemas';

/** The subset of a game the public shelf needs. */
export type ShelfGame = Pick<Game, 'id' | 'name' | 'description' | 'images' | 'calculator'>;

/**
 * Flip 7 ships with a built-in scorer, so it always appears on the shelf even
 * before an admin adds a record for it. An admin-added Flip 7 (with images)
 * replaces the fallback.
 */
const BUILTIN_FLIP7: ShelfGame = {
  id: 'builtin-flip7',
  name: FLIP7_NAME,
  description: FLIP7_DESCRIPTION,
  images: [],
  calculator: 'flip7',
};

export function hasCalculator(game: ShelfGame): boolean {
  return game.calculator === 'flip7' || game.name.trim().toLowerCase() === FLIP7_NAME.toLowerCase();
}

/** The games to show publicly: admin-curated list plus the built-in Flip 7. */
export function buildShelf(games: Game[]): ShelfGame[] {
  return games.some((g) => hasCalculator(g)) ? games : [BUILTIN_FLIP7, ...games];
}

/** Strips image tokens and markup so a card preview reads as plain prose. */
export function plainSnippet(text: string): string {
  return text
    .replace(/\[image:[^\]]*\]/gi, ' ')
    .replace(/^\s*(#{1,3}|[-*]|\d+\.)\s+/gm, '')
    .replace(/[*_`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
