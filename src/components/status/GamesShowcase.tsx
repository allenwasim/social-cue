import { useState } from 'react';
import { Link } from 'react-router';
import { StampCard } from '@/components/ui';
import { FLIP7_DESCRIPTION, FLIP7_NAME } from '@/lib/flip7';
import type { Game } from '@/lib/schemas';
import styles from './GamesShowcase.module.css';

interface GamesShowcaseProps {
  games: Game[];
}

type ShowcaseGame = Pick<Game, 'id' | 'name' | 'description' | 'images' | 'calculator'>;

const BUILTIN_FLIP7: ShowcaseGame = {
  id: 'builtin-flip7',
  name: FLIP7_NAME,
  description: FLIP7_DESCRIPTION,
  images: [],
  calculator: 'flip7',
};

function hasCalculator(game: ShowcaseGame): boolean {
  return game.calculator === 'flip7' || game.name.trim().toLowerCase() === FLIP7_NAME.toLowerCase();
}

/** Strips image tokens and markup so the card preview reads as plain prose. */
function plainSnippet(text: string): string {
  return text
    .replace(/\[image:[^\]]*\]/gi, ' ')
    .replace(/^\s*(#{1,3}|[-*]|\d+\.)\s+/gm, '')
    .replace(/[*_`>#]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function GamesShowcase({ games }: GamesShowcaseProps) {
  const [query, setQuery] = useState('');

  // Flip 7 always appears; if an admin added their own Flip 7 record we use
  // theirs (with its images) instead of the built-in fallback.
  const list: ShowcaseGame[] = games.some((g) => hasCalculator(g))
    ? games
    : [BUILTIN_FLIP7, ...games];

  if (list.length === 0) return null;

  const q = query.trim().toLowerCase();
  const filtered = q ? list.filter((g) => g.name.toLowerCase().includes(q)) : list;

  return (
    <section className={styles.section} aria-label="Games">
      <div className={styles.head}>
        <h2 className={styles.heading}>Games</h2>
        <input
          type="search"
          className={styles.search}
          placeholder="Search games…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search games"
        />
      </div>
      {filtered.length === 0 ? <p className={styles.noResults}>No games match “{query}”.</p> : null}
      <div className={styles.grid}>
        {filtered.map((game) => (
          <Link
            key={game.id}
            to={hasCalculator(game) ? '/play/flip7' : `/games/${game.id}`}
            className={styles.cardLink}
          >
            <GameCard game={game} cta={hasCalculator(game) ? 'Tap to play →' : 'How to play →'} />
          </Link>
        ))}
      </div>
    </section>
  );
}

function GameCard({ game, cta }: { game: ShowcaseGame; cta: string }) {
  return (
    <StampCard accent="paper" className={styles.card}>
      {game.images[0] ? (
        <img
          className={styles.cover}
          src={game.images[0]}
          alt={game.name}
          referrerPolicy="no-referrer"
        />
      ) : (
        <div className={styles.coverEmpty} aria-hidden="true">
          {game.name.charAt(0)}
        </div>
      )}
      <h3 className={styles.name}>{game.name}</h3>
      <p className={styles.snippet}>{plainSnippet(game.description)}</p>
      <span className={styles.cta}>{cta}</span>
    </StampCard>
  );
}
