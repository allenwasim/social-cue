import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { BottomSheet, Button, ConfirmDialog, StampCard } from '@/components/ui';
import { GameForm } from '@/components/modals/GameForm';
import { useGames } from '@/hooks/useGames';
import { useReadOnly } from '@/hooks/useReadOnly';
import { FLIP7_DESCRIPTION, FLIP7_NAME } from '@/lib/flip7';
import { gameScorer, isFlip7Game, playPath } from '@/lib/scorer';
import { presetForGame } from '@/lib/scorerPresets';
import { SHELF_PATH } from '@/lib/seo';
import type { Game } from '@/lib/schemas';
import styles from './GamesTab.module.css';

/** The website's games shelf: how-to-play guides, photos and score calculators. */
export function GamesTab() {
  const readOnly = useReadOnly();
  const { games, loading, addGame, updateGame, deleteGame } = useGames();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<{ game: Game; withScorer: boolean } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Game | null>(null);
  const [deleting, setDeleting] = useState(false);
  const seededRef = useRef(false);

  // Flip 7 ships as a real, editable game record so staff can refine its
  // tutorial and add photos. Seed it once if it's missing.
  useEffect(() => {
    if (loading || seededRef.current || readOnly) return;
    if (!games.some((g) => isFlip7Game(g))) {
      seededRef.current = true;
      void addGame({
        name: FLIP7_NAME,
        description: FLIP7_DESCRIPTION,
        images: [],
        order: 0,
        calculator: 'flip7',
      });
    }
  }, [loading, games, addGame, readOnly]);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteGame(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className={styles.tab} aria-labelledby="games-tab-title">
      <header className={styles.header}>
        <div>
          <h2 id="games-tab-title" className={styles.heading}>
            Games
          </h2>
          <p className={styles.lede}>
            The board &amp; card games on the <Link to={SHELF_PATH}>games shelf</Link>, with
            how-to-play guides, photos and score calculators.
          </p>
        </div>
        {!readOnly ? <Button onClick={() => setAdding(true)}>Add game</Button> : null}
      </header>

      {games.length === 0 ? (
        <p className={styles.empty}>{loading ? 'Loading…' : 'No games added yet.'}</p>
      ) : (
        <ul className={styles.gameList}>
          {games.map((g) => {
            const hasScorer = gameScorer(g) != null;
            const suggestion = presetForGame(g.name);
            return (
              <li key={g.id}>
                <StampCard accent="paper" padded={false} className={styles.gameCard}>
                  <div className={styles.gameRow}>
                    <div className={styles.gameThumbWrap}>
                      {g.images[0] ? (
                        <img className={styles.gameThumb} src={g.images[0]} alt={g.name} />
                      ) : (
                        <span className={styles.gameThumbEmpty}>No image</span>
                      )}
                    </div>
                    <div className={styles.gameInfo}>
                      <p className={styles.gameName}>
                        {g.name}
                        {hasScorer ? (
                          <Link className={styles.gameTag} to={playPath(g)}>
                            Score calculator
                          </Link>
                        ) : null}
                        {g.images.length > 1 ? (
                          <span className={styles.gameTag}>{g.images.length} photos</span>
                        ) : null}
                      </p>
                      <p className={styles.gameDesc}>{g.description || 'No description yet.'}</p>
                    </div>
                    <div className={styles.gameActions}>
                      {!hasScorer && !readOnly ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => setEditing({ game: g, withScorer: true })}
                        >
                          {suggestion ? `Add ${suggestion.label} calculator` : 'Add calculator'}
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={readOnly}
                        onClick={() => setEditing({ game: g, withScorer: false })}
                      >
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={readOnly}
                        onClick={() => setPendingDelete(g)}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </StampCard>
              </li>
            );
          })}
        </ul>
      )}

      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Add game" size="large">
        <GameForm
          onCancel={() => setAdding(false)}
          onSubmit={async (input) => {
            await addGame(input);
            setAdding(false);
          }}
        />
      </BottomSheet>

      <BottomSheet
        open={editing != null}
        onClose={() => setEditing(null)}
        title={editing?.withScorer ? `Score calculator · ${editing.game.name}` : 'Edit game'}
        size="large"
      >
        {editing ? (
          <GameForm
            key={editing.game.id}
            initial={{ ...editing.game, scorer: gameScorer(editing.game) }}
            startWithScorer={editing.withScorer}
            scorerOnly={editing.withScorer}
            onCancel={() => setEditing(null)}
            onSubmit={async (input) => {
              await updateGame(editing.game.id, input);
              setEditing(null);
            }}
          />
        ) : null}
      </BottomSheet>

      <ConfirmDialog
        open={pendingDelete != null}
        title="Delete this game?"
        body={
          pendingDelete ? (
            <>Removing &ldquo;{pendingDelete.name}&rdquo; from the games shelf.</>
          ) : null
        }
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </section>
  );
}
