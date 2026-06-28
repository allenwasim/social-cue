import { useMemo, useState } from 'react';
import { Button, Input, StampCard, StampPill } from '@/components/ui';
import { FLIP7_MAX_PLAYERS, FLIP7_MIN_PLAYERS, FLIP7_WINNING_SCORE } from '@/lib/flip7';
import styles from './Flip7Calculator.module.css';

interface Player {
  id: string;
  name: string;
  rounds: number[];
  current: string;
}

function newId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

function makePlayer(index: number): Player {
  return { id: newId(), name: `Player ${index + 1}`, rounds: [], current: '' };
}

function makePlayers(count: number): Player[] {
  return Array.from({ length: count }, (_, i) => makePlayer(i));
}

const total = (p: Player): number => p.rounds.reduce((a, b) => a + b, 0);

export function Flip7Calculator() {
  const [players, setPlayers] = useState<Player[]>(() => makePlayers(2));
  const [editing, setEditing] = useState<{ playerId: string; index: number } | null>(null);
  const [editValue, setEditValue] = useState('');

  const count = players.length;

  const ranked = useMemo(() => [...players].sort((a, b) => total(b) - total(a)), [players]);
  const topScore = ranked.length > 0 ? total(ranked[0]!) : 0;
  const winner = topScore >= FLIP7_WINNING_SCORE ? ranked[0] : null;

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

  function patch(id: string, fn: (p: Player) => Player) {
    setPlayers((prev) => prev.map((p) => (p.id === id ? fn(p) : p)));
  }

  function addRound(id: string) {
    patch(id, (p) => {
      const value = Number(p.current);
      if (!Number.isFinite(value) || p.current.trim() === '') return p;
      return { ...p, rounds: [...p.rounds, Math.round(value)], current: '' };
    });
  }

  function deleteRound(id: string, index: number) {
    patch(id, (p) => ({ ...p, rounds: p.rounds.filter((_, i) => i !== index) }));
  }

  function commitEdit() {
    if (!editing) return;
    const value = Number(editValue);
    if (Number.isFinite(value)) {
      patch(editing.playerId, (p) => ({
        ...p,
        rounds: p.rounds.map((r, i) => (i === editing.index ? Math.round(value) : r)),
      }));
    }
    setEditing(null);
    setEditValue('');
  }

  function resetCurrentInputs() {
    setPlayers((prev) => prev.map((p) => ({ ...p, current: '' })));
  }

  function startNewGame() {
    setPlayers((prev) => prev.map((p) => ({ ...p, rounds: [], current: '' })));
  }

  function resetAll() {
    setPlayers(makePlayers(count));
  }

  return (
    <div className={styles.calculator}>
      <section className={styles.controls}>
        <div className={styles.countRow}>
          <span className={styles.countLabel}>Players</span>
          <div className={styles.countButtons}>
            {Array.from(
              { length: FLIP7_MAX_PLAYERS - FLIP7_MIN_PLAYERS + 1 },
              (_, i) => FLIP7_MIN_PLAYERS + i,
            ).map((n) => (
              <button
                key={n}
                type="button"
                className={`${styles.countBtn} ${count === n ? styles.countBtnActive : ''}`}
                onClick={() => setCount(n)}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
        <div className={styles.quickActions}>
          <Button size="sm" variant="ghost" onClick={resetCurrentInputs}>
            Clear inputs
          </Button>
          <Button size="sm" variant="secondary" onClick={startNewGame}>
            New game
          </Button>
          <Button size="sm" variant="danger" onClick={resetAll}>
            Reset all
          </Button>
        </div>
      </section>

      {winner ? (
        <div className={styles.winnerBanner} role="status">
          🏆 <strong>{winner.name}</strong> wins with {total(winner)} points!
        </div>
      ) : null}

      <section className={styles.leaderboard}>
        <h2 className={styles.sectionHeading}>Leaderboard</h2>
        <ol className={styles.rankList}>
          {ranked.map((p, i) => {
            const score = total(p);
            const pct = Math.min(100, Math.round((score / FLIP7_WINNING_SCORE) * 100));
            const isLeader = i === 0 && score > 0;
            return (
              <li key={p.id} className={`${styles.rankRow} ${isLeader ? styles.rankLeader : ''}`}>
                <span className={styles.rankPos}>{i + 1}</span>
                <span className={styles.rankName}>{p.name}</span>
                <div className={styles.rankBarTrack}>
                  <span className={styles.rankBarFill} style={{ width: `${pct}%` }} />
                </div>
                <span className={styles.rankScore}>{score}</span>
              </li>
            );
          })}
        </ol>
      </section>

      <section className={styles.players}>
        {players.map((p) => {
          const score = total(p);
          const pct = Math.min(100, Math.round((score / FLIP7_WINNING_SCORE) * 100));
          const reached = score >= FLIP7_WINNING_SCORE;
          return (
            <StampCard key={p.id} accent={reached ? 'green' : 'paper'}>
              <div className={styles.playerBody}>
                <div className={styles.playerHead}>
                  <input
                    className={styles.nameInput}
                    value={p.name}
                    onChange={(e) => patch(p.id, (pl) => ({ ...pl, name: e.target.value }))}
                    aria-label="Player name"
                  />
                  <div className={styles.totalWrap}>
                    <span className={styles.totalValue}>{score}</span>
                    {reached ? <StampPill tone="available">Winner</StampPill> : null}
                  </div>
                </div>

                <div className={styles.progressTrack}>
                  <span className={styles.progressFill} style={{ width: `${pct}%` }} />
                </div>
                <p className={styles.progressLabel}>
                  {score} / {FLIP7_WINNING_SCORE}
                </p>

                <div className={styles.addRow}>
                  <Input
                    label="Round score"
                    inputMode="numeric"
                    value={p.current}
                    onChange={(e) => patch(p.id, (pl) => ({ ...pl, current: e.target.value }))}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') addRound(p.id);
                    }}
                    className={styles.roundInput}
                  />
                  <Button onClick={() => addRound(p.id)}>Add</Button>
                </div>

                {p.rounds.length > 0 ? (
                  <ul className={styles.rounds}>
                    {p.rounds.map((r, i) =>
                      editing?.playerId === p.id && editing.index === i ? (
                        <li key={i} className={styles.roundChipEdit}>
                          <input
                            className={styles.roundEditInput}
                            inputMode="numeric"
                            autoFocus
                            value={editValue}
                            onChange={(e) => setEditValue(e.target.value)}
                            onBlur={commitEdit}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') commitEdit();
                              if (e.key === 'Escape') {
                                setEditing(null);
                                setEditValue('');
                              }
                            }}
                          />
                        </li>
                      ) : (
                        <li key={i} className={styles.roundChip}>
                          <button
                            type="button"
                            className={styles.roundValue}
                            onClick={() => {
                              setEditing({ playerId: p.id, index: i });
                              setEditValue(String(r));
                            }}
                            title="Tap to edit"
                          >
                            R{i + 1}: {r}
                          </button>
                          <button
                            type="button"
                            className={styles.roundDelete}
                            aria-label={`Delete round ${i + 1}`}
                            onClick={() => deleteRound(p.id, i)}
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
              </div>
            </StampCard>
          );
        })}
      </section>
    </div>
  );
}
