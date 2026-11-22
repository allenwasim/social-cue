import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '@/components/ui';
import { Logo } from '@/components/brand';
import { Flip7Calculator } from '@/components/flip7/Flip7Calculator';
import { GameTutorial } from '@/components/status/GameTutorial';
import { useGames } from '@/hooks/useGames';
import { FLIP7_DESCRIPTION, FLIP7_NAME, FLIP7_WINNING_SCORE } from '@/lib/flip7';
import { SHELF_PATH } from '@/lib/seo';

import styles from './PublicFlip7Page.module.css';

function isFlip7(name: string, calculator?: string): boolean {
  return calculator === 'flip7' || name.trim().toLowerCase() === FLIP7_NAME.toLowerCase();
}

export function PublicFlip7Page() {
  const [started, setStarted] = useState(false);
  const { games } = useGames();

  // Use the admin-managed Flip 7 record (its tutorial + photos) when present.
  const game = games.find((g) => isFlip7(g.name, g.calculator));
  const description = game?.description ?? FLIP7_DESCRIPTION;
  const images = game?.images ?? [];

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to={SHELF_PATH} className={styles.back}>
          ‹ Back to the shelf
        </Link>
        <Logo size={36} />
      </header>

      <h1 className={styles.heading}>{game?.name ?? FLIP7_NAME}</h1>

      {started ? (
        <Flip7Calculator />
      ) : (
        <div className={styles.intro}>
          <GameTutorial description={description} images={images} />
          <div className={styles.startRow}>
            <Button size="lg" onClick={() => setStarted(true)}>
              Start game
            </Button>
            <span className={styles.note}>First to {FLIP7_WINNING_SCORE} points wins.</span>
          </div>
        </div>
      )}
    </div>
  );
}
