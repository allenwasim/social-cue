import { GamesSection, SitePage } from '@/components/marketing';
import { useClock } from '@/hooks/useClock';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { useGames } from '@/hooks/useGames';
import styles from './GamesShelfPage.module.css';

/**
 * The public games shelf, on its own page: every game the lounge has, each
 * with a how-to-play page. Reads only the world-readable `games` collection.
 */
export function GamesShelfPage() {
  useDocumentTitle('The Games Shelf — The Social Cue, Calicut');
  const { games } = useGames();
  const now = useClock();

  return (
    <SitePage now={now} linkBase="/home">
      <div className={styles.shelf}>
        <GamesSection games={games} />
      </div>
    </SitePage>
  );
}
