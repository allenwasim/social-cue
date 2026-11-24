import { useMemo, useState } from 'react';
import { Button, Input, StampCard, StampPill } from '@/components/ui';
import { playerTotal, progress, standings, type ScorePlayer } from '@/lib/scorer';
import type { Scorer } from '@/lib/schemas';
import styles from './ScoreCalculator.module.css';

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function makePlayer(index: number): ScorePlayer {
  return { id: newId(), name: `Player ${index + 1}`, rounds: [], counts: [] };
}

function makePlayers(count: number): ScorePlayer[] {
  return Array.from({ length: count }, (_, i) => makePlayer(i));
}

const plural = (n: number) => (Math.abs(n) === 1 ? 'point' : 'points');

interface ScoreCalculatorProps {
  scorer: Scorer;
}

/**
 * A table-side scorer for any game, shaped by its calculator setup: round by
 * round, or a score sheet of counted categories. State lives in the browser
 * only; nothing is saved.
 */
export function ScoreCalculator({ scorer }: ScoreCalculatorProps) {
  const startCount = Math.min(scorer.maxPlayers, Math.max(scorer.minPlayers, 2));
  const [players, setPlayers] = useState<ScorePlayer[]>(() => makePlayers(startCount));
  const [entries, setEntries] = useState<Record<string, string>>({});
  const [entryErrors, setEntryErrors] = useState<Record<string, string>>({});
  const [editing, setEditing] = useState<{ playerId: string; index: number } | null>(null);
  const [editValue, setEditValue] = useState('');

  const count = players.length;
  const result = useMemo(() => standings(players, scorer), [players, scorer]);
  const anyScore = players.some((p) => playerTotal(p, scorer) !== 0 || p.rounds.length > 0);
  const counts = Array.from(
    { length: scorer.maxPlayers - scorer.minPlayers + 1 },
    (_, i) => scorer.minPlayers + i,
  );

  function setCount(next: number) {
    setPlayers((prev) => {
      if (next === prev.length) return prev;
      if (next < prev.length) return prev.slice(0, next);
      return [
        ...prev,
        ...Array.from({ length: next - prev.length }, (_, i) => makePlayer(prev.length + i)),
      ];
    });
  }

  function patch(id: string, fn: (p: ScorePlayer) => ScorePlayer) {
    setPlayers((prev) => prev.map((p) => (p.id === id ? fn(p) : p)));
  }

  /** A round score as typed, or why it can't be banked. */
  function readScore(text: string): number | string {
    if (text.trim() === '') return 'Enter a score first.';
    const value = Number(text);
    if (!Number.isFinite(value)) return 'Enter a number.';
    if (value < 0 && !scorer.allowNegative) return 'Scores can’t go below zero in this game.';
    return Math.round(value);
  }

  function addRound(id: string) {
    const score = readScore(entries[id] ?? '');
    if (typeof score === 'string') {
      setEntryErrors((prev) => ({ ...prev, [id]: score }));
      return;
    }
    patch(id, (p) => ({ ...p, rounds: [...p.rounds, score] }));
    setEntries((prev) => ({ ...prev, [id]: '' }));
    setEntryErrors(({ [id]: _cleared, ...rest }) => rest);
  }

  function quickAdd(id: string, value: number) {
    setEntries((prev) => ({ ...prev, [id]: String((Number(prev[id]) || 0) + value) }));
  }

  function setCountFor(id: string, category: number, value: number) {
    const next = Math.max(0, Math.round(value));
    patch(id, (p) => {
      const counts = [...p.counts];
      counts[category] = Number.isFinite(next) ? next : 0;
      return { ...p, counts };
    });
  }

  function commitEdit() {
    if (!editing) return;
    const score = readScore(editValue);
    if (typeof score === 'number') {
      patch(editing.playerId, (p) => ({
        ...p,
        rounds: p.rounds.map((r, i) => (i === editing.index ? score : r)),
      }));
    }
    setEditing(null);
    setEditValue('');
  }

  function startNewGame() {
    setPlayers((prev) => prev.map((p) => ({ ...p, rounds: [], counts: [] })));
    setEntries({});
    setEntryErrors({});
  }

  function resetAll() {
    setPlayers(makePlayers(count));
    setEntries({});
    setEntryErrors({});
  }

  const winners = result.winners;
  const winningTotal = result.ranked[0]?.total ?? 0;

  return (
    <div className={styles.calculator}>
      <section className={styles.controls}>
        {counts.length > 1 ? (
          <div className={styles.countRow}>
            <span className={styles.countLabel}>Players</span>
            <div className={styles.countButtons}>
              {counts.map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={count === n}
                  className={`${styles.countBtn} ${count === n ? styles.countBtnActive : ''}`}
                  onClick={() => setCount(n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ) : null}
        <div className={styles.quickActions}>
          <Button size="sm" variant="secondary" onClick={startNewGame}>
            New game
          </Button>
          <Button size="sm" variant="danger" onClick={resetAll}>
            Reset all
          </Button>
        </div>
      </section>

      {winners.length > 0 ? (
        <div className={styles.winnerBanner} role="status">
          {winners.length === 1 ? (
            <>
              <strong>{winners[0]!.name}</strong> wins with {winningTotal} {plural(winningTotal)}.
            </>
          ) : (
            <>
              Tie: <strong>{winners.map((p) => p.name).join(' and ')}</strong> on {winningTotal}{' '}
              {plural(winningTotal)}.
            </>
          )}
        </div>
      ) : null}

      <section className={styles.leaderboard}>
        <h2 className={styles.sectionHeading}>Leaderboard</h2>
        <ol className={styles.rankList}>
          {result.ranked.map(({ player, total }, i) => (
            <li
              key={player.id}
              className={`${styles.rankRow} ${i === 0 && anyScore ? styles.rankLeader : ''}`}
            >
              <span className={styles.rankPos}>{i + 1}</span>
              <span className={styles.rankName}>{player.name}</span>
              <div className={styles.rankBarTrack}>
                {scorer.target != null ? (
                  <span
                    className={styles.rankBarFill}
                    style={{ width: `${Math.round(progress(total, scorer) * 100)}%` }}
                  />
                ) : null}
              </div>
              <span className={styles.rankScore}>{total}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.players}>
        {players.map((p) => {
          const total = playerTotal(p, scorer);
          const won = winners.some((w) => w.id === p.id);
          return (
            <StampCard key={p.id} accent={won ? 'green' : 'paper'}>
              <div className={styles.playerBody}>
                <div className={styles.playerHead}>
                  <input
                    className={styles.nameInput}
                    value={p.name}
                    onChange={(e) => patch(p.id, (pl) => ({ ...pl, name: e.target.value }))}
                    aria-label="Player name"
                  />
                  <div className={styles.totalWrap}>
                    <span className={styles.totalValue}>{total}</span>
                    {won ? <StampPill tone="available">Winner</StampPill> : null}
                  </div>
                </div>

                {scorer.target != null ? (
                  <>
                    <div className={styles.progressTrack}>
                      <span
                        className={styles.progressFill}
                        style={{ width: `${Math.round(progress(total, scorer) * 100)}%` }}
                      />
                    </div>
                    <p className={styles.progressLabel}>
                      {total} / {scorer.target}
                    </p>
                  </>
                ) : null}

                {scorer.mode === 'rounds' ? (
                  <RoundsEntry
                    player={p}
                    scorer={scorer}
                    entry={entries[p.id] ?? ''}
                    error={entryErrors[p.id]}
                    editing={editing?.playerId === p.id ? editing.index : null}
                    editValue={editValue}
                    onEntry={(text) => setEntries((prev) => ({ ...prev, [p.id]: text }))}
                    onAdd={() => addRound(p.id)}
                    onQuickAdd={(value) => quickAdd(p.id, value)}
                    onStartEdit={(index) => {
                      setEditing({ playerId: p.id, index });
                      setEditValue(String(p.rounds[index]));
                    }}
                    onEditValue={setEditValue}
                    onCommitEdit={commitEdit}
                    onCancelEdit={() => {
                      setEditing(null);
                      setEditValue('');
                    }}
                    onDelete={(index) =>
                      patch(p.id, (pl) => ({
                        ...pl,
                        rounds: pl.rounds.filter((_, i) => i !== index),
                      }))
                    }
                  />
                ) : (
                  <ul className={styles.sheet}>
                    {scorer.categories.map((category, i) => {
                      const n = p.counts[i] ?? 0;
                      return (
                        <li key={category.name} className={styles.sheetRow}>
                          <span className={styles.sheetName}>
                            {category.name}
                            <span className={styles.sheetPoints}>
                              {category.points} {plural(category.points)} each
                            </span>
                          </span>
                          <span className={styles.stepper}>
                            <button
                              type="button"
                              className={styles.stepBtn}
                              aria-label={`One fewer ${category.name} for ${p.name}`}
                              onClick={() => setCountFor(p.id, i, n - 1)}
                              disabled={n === 0}
                            >
                              −
                            </button>
                            <input
                              className={styles.stepValue}
                              inputMode="numeric"
                              aria-label={`${category.name} for ${p.name}`}
                              value={n}
                              onChange={(e) => setCountFor(p.id, i, Number(e.target.value))}
                            />
                            <button
                              type="button"
                              className={styles.stepBtn}
                              aria-label={`One more ${category.name} for ${p.name}`}
                              onClick={() => setCountFor(p.id, i, n + 1)}
                            >
                              +
                            </button>
                          </span>
                          <span className={styles.sheetSubtotal}>{n * category.points}</span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </StampCard>
          );
        })}
      </section>
    </div>
  );
}

interface RoundsEntryProps {
  player: ScorePlayer;
  scorer: Scorer;
  entry: string;
  error: string | undefined;
  /** Index of the round being corrected, if any. */
  editing: number | null;
  editValue: string;
  onEntry: (text: string) => void;
  onAdd: () => void;
  onQuickAdd: (value: number) => void;
  onStartEdit: (index: number) => void;
  onEditValue: (text: string) => void;
  onCommitEdit: () => void;
  onCancelEdit: () => void;
  onDelete: (index: number) => void;
}

function RoundsEntry({
  player,
  scorer,
  entry,
  error,
  editing,
  editValue,
  onEntry,
  onAdd,
  onQuickAdd,
  onStartEdit,
  onEditValue,
  onCommitEdit,
  onCancelEdit,
  onDelete,
}: RoundsEntryProps) {
  // Phone number pads have no minus key; games with penalties get the full keyboard.
  const inputMode = scorer.allowNegative ? 'text' : 'numeric';
  return (
    <>
      <div className={styles.addRow}>
        <Input
          label="Round score"
          inputMode={inputMode}
          value={entry}
          error={error}
          onChange={(e) => onEntry(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onAdd();
          }}
          className={styles.roundInput}
        />
        <Button onClick={onAdd}>Add</Button>
      </div>
      {scorer.quickAdds.length > 0 ? (
        <div className={styles.quickAdds}>
          {scorer.quickAdds.map((q) => (
            <button
              key={q.label}
              type="button"
              className={styles.quickAdd}
              onClick={() => onQuickAdd(q.value)}
            >
              {q.value >= 0 ? '+' : '−'}
              {Math.abs(q.value)} {q.label}
            </button>
          ))}
        </div>
      ) : null}

      {player.rounds.length > 0 ? (
        <ul className={styles.rounds}>
          {player.rounds.map((r, i) =>
            editing === i ? (
              <li key={i} className={styles.roundChipEdit}>
                <input
                  className={styles.roundEditInput}
                  inputMode={inputMode}
                  aria-label={`Round ${i + 1} score`}
                  autoFocus
                  value={editValue}
                  onChange={(e) => onEditValue(e.target.value)}
                  onBlur={onCommitEdit}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onCommitEdit();
                    if (e.key === 'Escape') onCancelEdit();
                  }}
                />
              </li>
            ) : (
              <li key={i} className={styles.roundChip}>
                <button
                  type="button"
                  className={styles.roundValue}
                  onClick={() => onStartEdit(i)}
                  title="Tap to edit"
                >
                  R{i + 1}: {r}
                </button>
                <button
                  type="button"
                  className={styles.roundDelete}
                  aria-label={`Delete round ${i + 1}`}
                  onClick={() => onDelete(i)}
                >
                  ×
                </button>
              </li>
            ),
          )}
        </ul>
      ) : (
        <p className={styles.noRounds}>No rounds yet.</p>
      )}
    </>
  );
}
