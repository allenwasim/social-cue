import { useState } from 'react';
import { Link } from 'react-router';
import clsx from 'clsx';
import { buildShelf, hasCalculator, plainSnippet } from '@/lib/gamesShelf';
import { playPath } from '@/lib/scorer';
import type { Game } from '@/lib/schemas';
import { Section, SectionHeading } from './Section';
import styles from './GamesSection.module.css';

interface GamesSectionProps {
  games: Game[];
}

/* Card accent bars cycle through the six stamps in the lockup. */
const ACCENTS = ['teal', 'marigold', 'olive', 'rust', 'crimson', 'charcoal'] as const;

/**
 * The whole games shelf, searchable: the body of the /shelf page, where the
 * old /status games tab and the QR codes on the tables now land. Data comes
 * from the public `games` collection plus the built-in Flip 7 scorer; games with
 * a score calculator open it, the rest open their how-to-play page.
 */
export function GamesSection({ games }: GamesSectionProps) {
  const [query, setQuery] = useState('');
  const shelf = buildShelf(games);
  const q = query.trim().toLowerCase();
  const filtered = q ? shelf.filter((g) => g.name.toLowerCase().includes(q)) : shelf;

  return (
    <Section id="games" tone="tint" accent="teal">
      <SectionHeading
        sectionId="games"
        level={1}
        lede="Tap a game for the house rules — or ask the staff for a walkthrough."
      >
        The games <em>shelf</em>
      </SectionHeading>
      <input
        type="search"
        className={styles.search}
        placeholder="Search games…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search games"
      />
      {filtered.length === 0 ? <p className={styles.noResults}>No games match “{query}”.</p> : null}
      <ul className={styles.grid}>
        {filtered.map((game, i) => (
          <li key={game.id} className={styles.item}>
            <Link
              className={clsx(styles.card, styles[`accent-${ACCENTS[i % ACCENTS.length]}`])}
              to={hasCalculator(game) ? playPath(game) : `/games/${game.id}`}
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
          </li>
        ))}
      </ul>
    </Section>
  );
}
