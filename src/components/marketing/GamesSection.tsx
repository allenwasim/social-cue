import { useState } from 'react';
import { Link } from 'react-router';
import clsx from 'clsx';
import { buildShelf, hasCalculator, plainSnippet } from '@/lib/gamesShelf';
import type { Game } from '@/lib/schemas';
import { Reveal } from './Reveal';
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
 * from the public `games` collection plus the built-in Flip 7 scorer.
 */
export function GamesSection({ games }: GamesSectionProps) {
  const [query, setQuery] = useState('');
  const shelf = buildShelf(games);
  const q = query.trim().toLowerCase();
  const filtered = q ? shelf.filter((g) => g.name.toLowerCase().includes(q)) : shelf;

  return (
    <Section id="games" tone="tint" accent="teal">
      <Reveal>
        <SectionHeading
          sectionId="games"
          level={1}
          lede="Tap a game for the house rules — or ask the staff for a walkthrough."
        >
          The games <em>shelf</em>
        </SectionHeading>
      </Reveal>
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
      <ul className={styles.grid}>
        {filtered.map((game, i) => (
          <Reveal as="li" key={game.id} delayMs={Math.min(i, 7) * 60} className={styles.item}>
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
      </ul>
    </Section>
  );
}
