import { presetForGame, SCORER_PRESETS } from './scorerPresets';
import { scorerSchema, type Scorer } from './schemas';

/** A calculator setup as the staff form holds it: every number still text. */
export interface ScorerDraft {
  mode: Scorer['mode'];
  winner: Scorer['winner'];
  /** Blank for no target. */
  target: string;
  minPlayers: string;
  maxPlayers: string;
  categories: { name: string; points: string }[];
  quickAdds: { label: string; value: string }[];
  allowNegative: boolean;
}

export function draftOf(scorer: Scorer): ScorerDraft {
  return {
    mode: scorer.mode,
    winner: scorer.winner,
    target: scorer.target != null ? String(scorer.target) : '',
    minPlayers: String(scorer.minPlayers),
    maxPlayers: String(scorer.maxPlayers),
    categories: scorer.categories.map((c) => ({ name: c.name, points: String(c.points) })),
    quickAdds: scorer.quickAdds.map((q) => ({ label: q.label, value: String(q.value) })),
    allowNegative: scorer.allowNegative,
  };
}

/** A new calculator for a game: its own preset when it has one, otherwise a points race. */
export function starterDraft(gameName: string): ScorerDraft {
  const preset = presetForGame(gameName) ?? SCORER_PRESETS.find((p) => p.id === 'race')!;
  return draftOf(preset.scorer);
}

const isBlank = (...parts: string[]) => parts.every((p) => p.trim() === '');
const toNumber = (text: string) => (text.trim() === '' ? Number.NaN : Number(text));

/**
 * The calculator a draft describes, or what to fix first. Blank rows are
 * dropped, and only the rows the chosen style uses are kept.
 */
export function scorerFromDraft(draft: ScorerDraft): { scorer: Scorer } | { error: string } {
  const target = draft.target.trim() === '' ? undefined : toNumber(draft.target);
  if (target !== undefined && !(Number.isInteger(target) && target > 0)) {
    return { error: 'The target must be a whole number above zero, or left blank.' };
  }
  const minPlayers = toNumber(draft.minPlayers);
  const maxPlayers = toNumber(draft.maxPlayers);
  if (!Number.isInteger(minPlayers) || !Number.isInteger(maxPlayers)) {
    return { error: 'Enter whole numbers for the player counts.' };
  }

  const sheet = draft.mode === 'sheet';
  const categories = sheet ? draft.categories.filter((c) => !isBlank(c.name, c.points)) : [];
  const quickAdds = sheet ? [] : draft.quickAdds.filter((q) => !isBlank(q.label, q.value));
  const badCategory = categories.find(
    (c) => !c.name.trim() || !Number.isFinite(toNumber(c.points)),
  );
  if (badCategory) return { error: 'Each category needs a name and its points.' };
  const badQuickAdd = quickAdds.find((q) => !q.label.trim() || !Number.isFinite(toNumber(q.value)));
  if (badQuickAdd) return { error: 'Each quick button needs a label and an amount.' };

  const parsed = scorerSchema.safeParse({
    mode: draft.mode,
    winner: draft.winner,
    ...(target !== undefined ? { target } : {}),
    minPlayers,
    maxPlayers,
    categories: categories.map((c) => ({ name: c.name, points: toNumber(c.points) })),
    quickAdds: quickAdds.map((q) => ({ label: q.label, value: toNumber(q.value) })),
    allowNegative: sheet ? false : draft.allowNegative,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue?.path[0];
    if (field === 'minPlayers' || field === 'maxPlayers') {
      return { error: 'Players must be between 1 and 12.' };
    }
    if (field === 'categories' && issue?.code === 'too_big') {
      return { error: 'A score sheet can have up to 12 categories.' };
    }
    if (field === 'quickAdds' && issue?.code === 'too_big') {
      return { error: 'Up to 8 quick buttons.' };
    }
    if (issue?.code === 'too_big') return { error: 'One of the names is too long.' };
    return { error: issue?.message ?? 'Check the calculator settings.' };
  }
  return { scorer: parsed.data };
}
