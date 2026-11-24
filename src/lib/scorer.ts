import { FLIP7_NAME } from './flip7';
import { FLIP7_SCORER } from './scorerPresets';
import type { Game, Scorer } from './schemas';

type GameRef = Pick<Game, 'id' | 'name' | 'calculator' | 'scorer'>;

/** The Flip 7 record: flagged by older docs, or simply named so. */
export function isFlip7Game(game: Pick<Game, 'name' | 'calculator'>): boolean {
  return game.calculator === 'flip7' || game.name.trim().toLowerCase() === FLIP7_NAME.toLowerCase();
}

/**
 * A game's score calculator, if it has one. Flip 7 is built in, so its record
 * always has one: the Flip 7 setup until staff save their own.
 */
export function gameScorer(game: Pick<Game, 'name' | 'calculator' | 'scorer'>): Scorer | undefined {
  return game.scorer ?? (isFlip7Game(game) ? FLIP7_SCORER : undefined);
}

/**
 * The public page that plays a game's calculator. Flip 7 keeps the address
 * already printed on the table QR codes.
 */
export function playPath(game: GameRef): string {
  return isFlip7Game(game) ? '/play/flip7' : `/play/${game.id}`;
}

/** One player's state at the table: banked rounds, or counts per sheet category. */
export interface ScorePlayer {
  id: string;
  name: string;
  rounds: number[];
  counts: number[];
}

export function playerTotal(player: ScorePlayer, scorer: Scorer): number {
  if (scorer.mode === 'rounds') return player.rounds.reduce((sum, r) => sum + r, 0);
  return scorer.categories.reduce(
    (sum, category, i) => sum + category.points * (player.counts[i] ?? 0),
    0,
  );
}

export interface Standings {
  /** Best first, by the game's winning rule; ties keep seating order. */
  ranked: { player: ScorePlayer; total: number }[];
  /** A total has reached the target. */
  over: boolean;
  /** Everyone sharing the best total once the game is over; empty before. */
  winners: ScorePlayer[];
}

export function standings(players: ScorePlayer[], scorer: Scorer): Standings {
  const direction = scorer.winner === 'highest' ? -1 : 1;
  const ranked = players
    .map((player) => ({ player, total: playerTotal(player, scorer) }))
    .sort((a, b) => direction * (a.total - b.total));
  const over = scorer.target != null && ranked.some((r) => r.total >= scorer.target!);
  const best = ranked[0]?.total;
  return {
    ranked,
    over,
    winners: over ? ranked.filter((r) => r.total === best).map((r) => r.player) : [],
  };
}

/** How far a total is towards the target, 0–1; 0 when the game has none. */
export function progress(total: number, scorer: Scorer): number {
  if (scorer.target == null || total <= 0) return 0;
  return Math.min(1, total / scorer.target);
}

/** The calculator's winning rule in a sentence, for the top of its page. */
export function describeScorer(scorer: Scorer): string {
  const target = scorer.target;
  if (target == null) {
    return scorer.winner === 'highest' ? 'The highest total wins.' : 'The lowest total wins.';
  }
  return scorer.winner === 'highest'
    ? `First to ${target} points wins.`
    : `The game ends when someone reaches ${target} points; the lowest total wins.`;
}
