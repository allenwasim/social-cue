import { FLIP7_BONUS, FLIP7_MAX_PLAYERS, FLIP7_MIN_PLAYERS, FLIP7_WINNING_SCORE } from './flip7';
import type { Scorer } from './schemas';

export interface ScorerPreset {
  id: string;
  label: string;
  scorer: Scorer;
  /** Game names (lower case, spaces removed) the preset is the standard calculator for. */
  games?: readonly string[];
}

export const FLIP7_SCORER: Scorer = {
  mode: 'rounds',
  winner: 'highest',
  target: FLIP7_WINNING_SCORE,
  minPlayers: FLIP7_MIN_PLAYERS,
  maxPlayers: FLIP7_MAX_PLAYERS,
  categories: [],
  quickAdds: [{ label: 'Flip 7 bonus', value: FLIP7_BONUS }],
  allowNegative: false,
};

/**
 * Starting points for a game's calculator. The named games follow their
 * published rules; the rest are shapes to adjust to any game.
 */
export const SCORER_PRESETS: readonly ScorerPreset[] = [
  { id: 'flip7', label: 'Flip 7', scorer: FLIP7_SCORER, games: ['flip7'] },
  {
    id: 'uno',
    label: 'UNO',
    // The round's winner scores the cards left in everyone else's hands:
    // face value for numbers, 20 for action cards, 50 for wilds. First to 500.
    scorer: {
      mode: 'rounds',
      winner: 'highest',
      target: 500,
      minPlayers: 2,
      maxPlayers: 10,
      categories: [],
      quickAdds: [
        { label: 'Skip / Reverse / +2', value: 20 },
        { label: 'Wild / Wild +4', value: 50 },
      ],
      allowNegative: false,
    },
    games: ['uno'],
  },
  {
    id: 'catan',
    label: 'Catan',
    // Victory points, first to 10.
    scorer: {
      mode: 'sheet',
      winner: 'highest',
      target: 10,
      minPlayers: 2,
      maxPlayers: 6,
      categories: [
        { name: 'Settlements', points: 1 },
        { name: 'Cities', points: 2 },
        { name: 'Longest road', points: 2 },
        { name: 'Largest army', points: 2 },
        { name: 'Victory point cards', points: 1 },
      ],
      quickAdds: [],
      allowNegative: false,
    },
    games: ['catan', 'settlersofcatan', 'thesettlersofcatan'],
  },
  {
    id: 'race',
    label: 'Points race: first to a target',
    scorer: {
      mode: 'rounds',
      winner: 'highest',
      target: 100,
      minPlayers: 2,
      maxPlayers: 8,
      categories: [],
      quickAdds: [],
      allowNegative: false,
    },
  },
  {
    id: 'lowest',
    label: 'Lowest score wins (like Hearts)',
    scorer: {
      mode: 'rounds',
      winner: 'lowest',
      target: 100,
      minPlayers: 2,
      maxPlayers: 8,
      categories: [],
      quickAdds: [],
      allowNegative: false,
    },
  },
  {
    id: 'sheet',
    label: 'End-of-game score sheet',
    scorer: {
      mode: 'sheet',
      winner: 'highest',
      minPlayers: 1,
      maxPlayers: 6,
      categories: [{ name: 'Points', points: 1 }],
      quickAdds: [],
      allowNegative: false,
    },
  },
];

const normalise = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The preset made for this game, if it is one of the named ones. */
export function presetForGame(name: string): ScorerPreset | undefined {
  const key = normalise(name);
  return SCORER_PRESETS.find((p) => p.games?.includes(key));
}
