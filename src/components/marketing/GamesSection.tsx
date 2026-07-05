import { useState } from 'react';
import { Link } from 'react-router';
import clsx from 'clsx';
import { buildShelf, hasCalculator, plainSnippet } from '@/lib/gamesShelf';
import type { Game } from '@/lib/schemas';
import { Reveal } from './Reveal';
import { Section } from './Section';
import styles from './GamesSection.module.css';

interface GamesSectionProps {
  games: Game[];
}

/* Card accent bars cycle through the six stamps in the lockup. */
const ACCENTS = ['teal', 'yellow', 'olive', 'orange', 'red', 'charcoal'] as const;

/**
 * The whole games shelf, searchable — this replaced the old /status games
 * tab, so shared game links land here. Data comes from the public `games`
 * collection plus the built-in Flip 7 scorer.
 */
export function GamesSection({ games }: GamesSectionProps) {
  const [query, setQuery] = useState('');
  const shelf = buildShelf(games);
  const q = query.trim().toLowerCase();
  const filtered = q ? shelf.filter((g) => g.name.toLowerCase().includes(q)) : shelf;

  return (
    <Section
      id="games"
      number="05"
      title="The games shelf"
      lede="Tap a game for the house rules — or ask the staff for a walkthrough."
      tone="tint"
      accent="red"
    >
      <Reveal>
        <input
          type="search"
          className={styles.search}
          placeholder="Search games…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search games"
        />
      </Reveal>
      {filtered.length === 0 ? <p className={styles.noResults}>No games match “{query}”.</p> : null}
      <div className={styles.grid}>
        {filtered.map((game, i) => (
          <Reveal key={game.id} delayMs={Math.min(i, 7) * 60}>
            <Link
              className={clsx(styles.card, styles[`accent-${ACCENTS[i % ACCENTS.length]}`])}
              to={hasCalculator(game) ? '/play/flip7' : `/games/${game.id}`}
            >
              {game.images[0] ? (
                <img
                  className={styles.cover}
                  src={game.images[0]}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <span className={styles.coverEmpty} aria-hidden="true">
                  {game.name.charAt(0)}
                </span>
              )}
              <span className={styles.body}>
                <span className={styles.name}>{game.name}</span>
                {plainSnippet(game.description) ? (
                  <span className={styles.snippet}>{plainSnippet(game.description)}</span>
                ) : null}
                <span className={styles.cta}>
                  {hasCalculator(game) ? 'Tap to play →' : 'How to play →'}
                </span>
              </span>
            </Link>
          </Reveal>
        ))}
      </div>
    </Section>
  );
}
