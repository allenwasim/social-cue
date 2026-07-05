import { Link } from 'react-router';
import type { Game } from '@/lib/schemas';
import { Reveal } from './Reveal';
import { Section } from './Section';
import cta from './cta.module.css';
import styles from './GamesTeaserSection.module.css';

const TEASER_COUNT = 4;

interface GamesTeaserSectionProps {
  games: Game[];
}

/**
 * A peek at the games shelf. Games come from the public `games` collection
 * (already sorted by display order); the section disappears when the shelf
 * is empty rather than showing a bare heading.
 */
export function GamesTeaserSection({ games }: GamesTeaserSectionProps) {
  if (games.length === 0) return null;
  return (
    <Section
      id="games"
      number="05"
      title="From the games shelf"
      lede="Tap a game for the house rules — or ask the staff for a walkthrough."
      tone="tint"
    >
      <div className={styles.grid}>
        {games.slice(0, TEASER_COUNT).map((game, i) => (
          <Reveal key={game.id} delayMs={i * 90}>
            <Link className={styles.card} to={`/games/${game.id}`}>
              {game.images[0] ? (
                <img
                  className={styles.image}
                  src={game.images[0]}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              ) : (
                <span className={styles.placeholder} aria-hidden="true" />
              )}
              <span className={styles.name}>{game.name}</span>
            </Link>
          </Reveal>
        ))}
      </div>
      <Reveal delayMs={TEASER_COUNT * 90}>
        <div className={styles.more}>
          <Link className={cta.ghost} to="/status?tab=games">
            Browse the whole shelf
          </Link>
        </div>
      </Reveal>
    </Section>
  );
}
