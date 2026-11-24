import { describe, expect, test } from 'vitest';
import {
  describeScorer,
  gameScorer,
  isFlip7Game,
  playPath,
  playerTotal,
  progress,
  standings,
} from './scorer';
import { draftOf, scorerFromDraft, starterDraft } from './scorerDraft';
import { FLIP7_SCORER, presetForGame, SCORER_PRESETS } from './scorerPresets';
import { scorerSchema, type Scorer } from './schemas';

const player = (id: string, rounds: number[] = [], counts: number[] = []) => ({
  id,
  name: id,
  rounds,
  counts,
});

const catan = SCORER_PRESETS.find((p) => p.id === 'catan')!.scorer;
const hearts = SCORER_PRESETS.find((p) => p.id === 'lowest')!.scorer;

describe('presets', () => {
  test('every preset is a valid calculator', () => {
    for (const preset of SCORER_PRESETS) {
      expect(scorerSchema.safeParse(preset.scorer).success, preset.id).toBe(true);
    }
  });

  test('named games get their own preset whatever the spelling', () => {
    expect(presetForGame('UNO')?.id).toBe('uno');
    expect(presetForGame('catan')?.id).toBe('catan');
    expect(presetForGame('Flip7')?.id).toBe('flip7');
    expect(presetForGame('Flip 7')?.id).toBe('flip7');
    expect(presetForGame('Monopoly No Mercy')).toBeUndefined();
  });
});

describe('which games have a calculator', () => {
  test('a configured scorer wins over the built-in Flip 7 setup', () => {
    expect(gameScorer({ name: 'Flip7', calculator: 'flip7', scorer: hearts })).toBe(hearts);
  });

  test('Flip 7 always scores, by flag or by name; other games only once set up', () => {
    expect(gameScorer({ name: 'Flip7', calculator: 'flip7' })).toBe(FLIP7_SCORER);
    expect(gameScorer({ name: 'flip 7' })).toBe(FLIP7_SCORER);
    expect(gameScorer({ name: 'Catan' })).toBeUndefined();
  });

  test('Flip 7 keeps the address on the table QR codes; other games play at their id', () => {
    expect(playPath({ id: 'abc', name: 'Flip7', calculator: 'flip7' })).toBe('/play/flip7');
    expect(playPath({ id: 'abc', name: 'Flip 7' })).toBe('/play/flip7');
    expect(playPath({ id: 'xyz', name: 'UNO', scorer: hearts })).toBe('/play/xyz');
    expect(isFlip7Game({ name: 'UNO' })).toBe(false);
  });
});

describe('totals and standings', () => {
  test('rounds add up; a sheet multiplies each count by its points', () => {
    expect(playerTotal(player('a', [12, 30, 15]), FLIP7_SCORER)).toBe(57);
    // 3 settlements, 2 cities, longest road.
    expect(playerTotal(player('a', [], [3, 2, 1, 0, 0]), catan)).toBe(9);
  });

  test('the first to the target wins when the highest total wins', () => {
    const result = standings([player('a', [150]), player('b', [205])], FLIP7_SCORER);
    expect(result.ranked.map((r) => r.player.id)).toEqual(['b', 'a']);
    expect(result.over).toBe(true);
    expect(result.winners.map((p) => p.id)).toEqual(['b']);
  });

  test('when the lowest total wins, reaching the target ends the game for the lowest', () => {
    const result = standings(
      [player('a', [40, 62]), player('b', [20, 30]), player('c', [50, 10])],
      hearts,
    );
    expect(result.over).toBe(true);
    expect(result.winners.map((p) => p.id)).toEqual(['b']);
  });

  test('nobody wins before the target, and a game without one never ends by itself', () => {
    expect(standings([player('a', [90])], FLIP7_SCORER).winners).toEqual([]);
    const open: Scorer = { ...FLIP7_SCORER, target: undefined };
    expect(standings([player('a', [9999])], open).over).toBe(false);
  });

  test('a shared best total is a tie between those players', () => {
    const result = standings([player('a', [200]), player('b', [200])], FLIP7_SCORER);
    expect(result.winners.map((p) => p.id)).toEqual(['a', 'b']);
  });

  test('progress runs from 0 to 1 against the target', () => {
    expect(progress(50, FLIP7_SCORER)).toBe(0.25);
    expect(progress(400, FLIP7_SCORER)).toBe(1);
    expect(progress(-20, FLIP7_SCORER)).toBe(0);
    expect(progress(50, { ...FLIP7_SCORER, target: undefined })).toBe(0);
  });
});

describe('the staff editor draft', () => {
  test('a preset survives a round trip through the form', () => {
    for (const preset of SCORER_PRESETS) {
      expect(scorerFromDraft(draftOf(preset.scorer))).toEqual({ scorer: preset.scorer });
    }
  });

  test('blank rows are dropped and only the chosen style keeps its rows', () => {
    const draft = draftOf(catan);
    draft.categories.push({ name: ' ', points: '' });
    draft.quickAdds.push({ label: 'Bonus', value: '5' });
    const result = scorerFromDraft(draft);
    expect(result).toEqual({ scorer: { ...catan, quickAdds: [] } });
  });

  test('a blank target means the game has none', () => {
    const result = scorerFromDraft({ ...draftOf(FLIP7_SCORER), target: '' });
    expect('scorer' in result && result.scorer.target).toBeUndefined();
  });

  test('mistakes come back as one plain sentence', () => {
    const base = draftOf(FLIP7_SCORER);
    expect(scorerFromDraft({ ...base, target: '0' })).toEqual({
      error: expect.stringMatching(/target/) as string,
    });
    expect(scorerFromDraft({ ...base, minPlayers: '5', maxPlayers: '2' })).toEqual({
      error: 'Minimum players cannot exceed the maximum',
    });
    expect(scorerFromDraft({ ...base, maxPlayers: '40' })).toEqual({
      error: 'Players must be between 1 and 12.',
    });
    expect(
      scorerFromDraft({ ...draftOf(catan), categories: [{ name: 'Cities', points: 'two' }] }),
    ).toEqual({ error: 'Each category needs a name and its points.' });
    expect(scorerFromDraft({ ...draftOf(catan), categories: [] })).toEqual({
      error: 'A score sheet needs at least one category',
    });
  });
});

test('each calculator explains how it is won in one sentence', () => {
  expect(describeScorer(FLIP7_SCORER)).toBe('First to 200 points wins.');
  expect(describeScorer(hearts)).toBe(
    'The game ends when someone reaches 100 points; the lowest total wins.',
  );
  expect(describeScorer({ ...hearts, target: undefined })).toBe('The lowest total wins.');
  expect(describeScorer({ ...catan, target: undefined })).toBe('The highest total wins.');
});

test('a new calculator starts from the game’s own preset, or a points race', () => {
  expect(starterDraft('UNO').target).toBe('500');
  expect(starterDraft('Life in Reterra')).toEqual(
    draftOf(SCORER_PRESETS.find((p) => p.id === 'race')!.scorer),
  );
});
