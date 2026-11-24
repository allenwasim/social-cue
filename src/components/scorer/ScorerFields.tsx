import { useId } from 'react';
import { Button, Input } from '@/components/ui';
import { draftOf, starterDraft, type ScorerDraft } from '@/lib/scorerDraft';
import { presetForGame, SCORER_PRESETS } from '@/lib/scorerPresets';
import styles from './ScorerFields.module.css';

interface ScorerFieldsProps {
  gameName: string;
  /** Null when the game has no calculator. */
  draft: ScorerDraft | null;
  onChange: (draft: ScorerDraft | null) => void;
  /** The calculator can be adjusted but not removed (Flip 7 always has one). */
  required?: boolean;
}

/** The staff editor for a game's score calculator, inside the game form. */
export function ScorerFields({ gameName, draft, onChange, required = false }: ScorerFieldsProps) {
  const id = useId();
  const suggested = presetForGame(gameName);

  function set<K extends keyof ScorerDraft>(key: K, value: ScorerDraft[K]) {
    if (draft) onChange({ ...draft, [key]: value });
  }

  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>Score calculator</legend>
      {required ? (
        <p className={styles.hint}>
          {gameName.trim() || 'This game'} always has its calculator. Adjust it here.
        </p>
      ) : (
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={draft != null}
            onChange={(e) => onChange(e.target.checked ? starterDraft(gameName) : null)}
          />
          Players can keep score for this game on its page
        </label>
      )}

      {draft ? (
        <>
          <label className={styles.field}>
            <span className={styles.label}>Start from</span>
            <select
              className={styles.select}
              value=""
              onChange={(e) => {
                const preset = SCORER_PRESETS.find((p) => p.id === e.target.value);
                if (preset) onChange(draftOf(preset.scorer));
              }}
            >
              <option value="">Keep these settings</option>
              {SCORER_PRESETS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                  {p.id === suggested?.id ? ' (made for this game)' : ''}
                </option>
              ))}
            </select>
          </label>

          <Choice
            label="How scores are kept"
            name={`${id}-mode`}
            value={draft.mode}
            options={[
              ['rounds', 'Round by round'],
              ['sheet', 'Score sheet'],
            ]}
            onChange={(mode) => set('mode', mode)}
          />
          <p className={styles.hint}>
            {draft.mode === 'rounds'
              ? 'Each round, every player adds what they scored; totals run on.'
              : 'Each player counts what they have in every category; the total is count × points.'}
          </p>

          <Choice
            label="Who wins"
            name={`${id}-winner`}
            value={draft.winner}
            options={[
              ['highest', 'Highest total'],
              ['lowest', 'Lowest total'],
            ]}
            onChange={(winner) => set('winner', winner)}
          />

          <div className={styles.numbers}>
            <Input
              label="Game ends at (points)"
              placeholder="No limit"
              inputMode="numeric"
              value={draft.target}
              onChange={(e) => set('target', e.target.value)}
            />
            <Input
              label="Fewest players"
              inputMode="numeric"
              value={draft.minPlayers}
              onChange={(e) => set('minPlayers', e.target.value)}
            />
            <Input
              label="Most players"
              inputMode="numeric"
              value={draft.maxPlayers}
              onChange={(e) => set('maxPlayers', e.target.value)}
            />
          </div>

          {draft.mode === 'sheet' ? (
            <Rows
              title="Categories"
              hint="What players count at the end, and what each one is worth (negative for penalties)."
              nameLabel="Category"
              valueLabel="Points each"
              rows={draft.categories.map((c) => [c.name, c.points])}
              addLabel="Add category"
              max={12}
              onChange={(rows) =>
                set(
                  'categories',
                  rows.map(([name, points]) => ({ name, points })),
                )
              }
            />
          ) : (
            <>
              <Rows
                title="Quick buttons"
                hint="One-tap amounts added to the round being typed, e.g. 50 for a wild card."
                nameLabel="Label"
                valueLabel="Points"
                rows={draft.quickAdds.map((q) => [q.label, q.value])}
                addLabel="Add quick button"
                max={8}
                onChange={(rows) =>
                  set(
                    'quickAdds',
                    rows.map(([label, value]) => ({ label, value })),
                  )
                }
              />
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={draft.allowNegative}
                  onChange={(e) => set('allowNegative', e.target.checked)}
                />
                Round scores can be negative (penalties)
              </label>
            </>
          )}
        </>
      ) : null}
    </fieldset>
  );
}

function Choice<T extends string>({
  label,
  name,
  value,
  options,
  onChange,
}: {
  label: string;
  name: string;
  value: T;
  options: [T, string][];
  onChange: (value: T) => void;
}) {
  return (
    <div className={styles.field} role="radiogroup" aria-label={label}>
      <span className={styles.label}>{label}</span>
      <div className={styles.choice}>
        {options.map(([option, text]) => (
          <label
            key={option}
            className={`${styles.choiceOption} ${value === option ? styles.choiceActive : ''}`}
          >
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {text}
          </label>
        ))}
      </div>
    </div>
  );
}

function Rows({
  title,
  hint,
  nameLabel,
  valueLabel,
  rows,
  addLabel,
  max,
  onChange,
}: {
  title: string;
  hint: string;
  nameLabel: string;
  valueLabel: string;
  rows: [string, string][];
  addLabel: string;
  max: number;
  onChange: (rows: [string, string][]) => void;
}) {
  const update = (i: number, cell: 0 | 1, text: string) =>
    onChange(
      rows.map((row, j) => (j === i ? (cell === 0 ? [text, row[1]] : [row[0], text]) : row)),
    );

  return (
    <div className={styles.field}>
      <span className={styles.label}>{title}</span>
      <span className={styles.hint}>{hint}</span>
      {rows.length > 0 ? (
        <ul className={styles.rows}>
          {rows.map(([name, value], i) => (
            <li key={i} className={styles.row}>
              <Input
                aria-label={`${nameLabel} ${i + 1}`}
                placeholder={nameLabel}
                value={name}
                onChange={(e) => update(i, 0, e.target.value)}
              />
              <Input
                aria-label={`${valueLabel} ${i + 1}`}
                placeholder={valueLabel}
                inputMode="text"
                value={value}
                onChange={(e) => update(i, 1, e.target.value)}
                className={styles.rowValue}
              />
              <button
                type="button"
                className={styles.remove}
                aria-label={`Remove ${nameLabel.toLowerCase()} ${i + 1}`}
                onClick={() => onChange(rows.filter((_, j) => j !== i))}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {rows.length < max ? (
        <Button
          size="sm"
          variant="secondary"
          className={styles.add}
          onClick={() => onChange([...rows, ['', '']])}
        >
          {addLabel}
        </Button>
      ) : null}
    </div>
  );
}
