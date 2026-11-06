import { useReadOnly } from '@/hooks/useReadOnly';
import { useEffect, useRef, useState } from 'react';
import { Button, BottomSheet, ConfirmDialog, StampCard } from '@/components/ui';
import { GameForm } from '@/components/modals/GameForm';
import { useGames } from '@/hooks/useGames';
import { FLIP7_DESCRIPTION, FLIP7_NAME } from '@/lib/flip7';
import type { Game } from '@/lib/schemas';
import styles from './GamesAdminPage.module.css';

export function GamesAdminPage() {
  const readOnly = useReadOnly();
  const { games, loading, addGame, updateGame, deleteGame } = useGames();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Game | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Game | null>(null);
  const [deleting, setDeleting] = useState(false);
  const seededRef = useRef(false);

  // Flip 7 ships as a real, editable game record so admins can refine its
  // tutorial and add photos. Seed it once if it's missing.
  useEffect(() => {
    if (loading || seededRef.current) return;
    const hasFlip7 = games.some(
      (g) => g.calculator === 'flip7' || g.name.trim().toLowerCase() === FLIP7_NAME.toLowerCase(),
    );
    if (!hasFlip7) {
      seededRef.current = true;
      void addGame({
        name: FLIP7_NAME,
        description: FLIP7_DESCRIPTION,
        images: [],
        order: 0,
        calculator: 'flip7',
      });
    }
  }, [loading, games, addGame]);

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
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Games</h1>
          <p className={styles.lede}>
            Add the board &amp; card games you offer, with how-to-play guides and photos. They show
            on the public status page&apos;s Games tab.
          </p>
        </div>
        {!readOnly ? <Button onClick={() => setAdding(true)}>Add game</Button> : null}
      </header>

      {games.length === 0 ? (
        <p className={styles.empty}>{loading ? 'Loading…' : 'No games added yet.'}</p>
      ) : (
        <ul className={styles.gameList}>
          {games.map((g) => (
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
                      {g.calculator === 'flip7' ? (
                        <span className={styles.gameTag}>has scorer</span>
                      ) : null}
                      {g.images.length > 1 ? (
                        <span className={styles.gameTag}>{g.images.length} photos</span>
                      ) : null}
                    </p>
                    <p className={styles.gameDesc}>{g.description || 'No description yet.'}</p>
                  </div>
                  <div className={styles.gameActions}>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={readOnly}
                      onClick={() => setEditing(g)}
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
          ))}
        </ul>
      )}

      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Add game">
        <GameForm
          onCancel={() => setAdding(false)}
          onSubmit={async (input) => {
            await addGame(input);
            setAdding(false);
          }}
        />
      </BottomSheet>

      <BottomSheet open={editing != null} onClose={() => setEditing(null)} title="Edit game">
        {editing ? (
          <GameForm
            initial={{
              name: editing.name,
              description: editing.description,
              images: editing.images,
              order: editing.order,
            }}
            onCancel={() => setEditing(null)}
            onSubmit={async (input) => {
              await updateGame(editing.id, {
                ...input,
                ...(editing.calculator ? { calculator: editing.calculator } : {}),
              });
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
            <>Removing &ldquo;{pendingDelete.name}&rdquo; from the status page.</>
          ) : null
        }
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
