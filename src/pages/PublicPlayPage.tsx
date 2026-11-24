import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { Button } from '@/components/ui';
import { Logo } from '@/components/brand';
import { ScoreCalculator } from '@/components/scorer/ScoreCalculator';
import { GameTutorial } from '@/components/status/GameTutorial';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useGames } from '@/hooks/useGames';
import { BUILTIN_FLIP7, type ShelfGame } from '@/lib/gamesShelf';
import { describeScorer, gameScorer, isFlip7Game } from '@/lib/scorer';
import { SHELF_PATH } from '@/lib/seo';
import styles from './PublicPlayPage.module.css';

/**
 * A game's how-to-play guide followed by its score calculator, at
 * /play/:gameId. `/play/flip7` is the address on the table QR codes: it finds
 * the Flip 7 record, or the built-in one before staff have added it.
 */
export function PublicPlayPage() {
  const { gameId } = useParams();
  const [started, setStarted] = useState(false);
  const { games, loading } = useGames();

  const flip7 = gameId === 'flip7';
  const game: ShelfGame | undefined = flip7
    ? (games.find((g) => isFlip7Game(g)) ?? BUILTIN_FLIP7)
    : games.find((g) => g.id === gameId);
  const scorer = game ? gameScorer(game) : undefined;
  useDocumentTitle(game ? `${game.name} score calculator — The Social Cue` : 'The Social Cue');

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to={SHELF_PATH} className={styles.back}>
          ‹ Back to the shelf
        </Link>
        <Logo size={36} />
      </header>

      {!game || !scorer ? (
        <p className={styles.note}>
          {loading ? 'Loading…' : 'This game has no score calculator yet. Ask the staff.'}
        </p>
      ) : (
        <>
          <h1 className={styles.heading}>{game.name}</h1>
          {started ? (
            <ScoreCalculator scorer={scorer} />
          ) : (
            <div className={styles.intro}>
              <GameTutorial description={game.description} images={game.images} />
              <div className={styles.startRow}>
                <Button size="lg" onClick={() => setStarted(true)}>
                  Start game
                </Button>
                <span className={styles.note}>{describeScorer(scorer)}</span>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
