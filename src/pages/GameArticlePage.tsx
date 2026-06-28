import { Link, useParams } from 'react-router';
import { Logo } from '@/components/brand';
import { GameTutorial } from '@/components/status/GameTutorial';
import { useGames } from '@/hooks/useGames';
import styles from './GameArticlePage.module.css';

export function GameArticlePage() {
  const { gameId } = useParams();
  const { games, loading } = useGames();
  const game = games.find((g) => g.id === gameId);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link to="/status?tab=games" className={styles.back}>
          ‹ Back to games
        </Link>
        <Logo size={36} />
      </header>

      {loading && !game ? (
        <p className={styles.muted}>Loading…</p>
      ) : !game ? (
        <p className={styles.muted}>That game could not be found.</p>
      ) : (
        <article className={styles.article}>
          <h1 className={styles.title}>How to play {game.name}</h1>
          <GameTutorial description={game.description} images={game.images} />
        </article>
      )}
    </div>
  );
}
