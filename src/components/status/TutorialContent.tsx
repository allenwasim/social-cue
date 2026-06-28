import type { ReactNode } from 'react';
import styles from './TutorialContent.module.css';

interface TutorialContentProps {
  text: string;
  images: string[];
}

/**
 * Renders a markdown-lite tutorial (CATAN-style article) without any raw HTML,
 * so there is no XSS surface. Supported syntax, one marker per line:
 *   ## Section heading        → h2
 *   ### Sub heading           → h3
 *   - bullet                  → unordered list (consecutive lines group)
 *   1. step                   → ordered list (consecutive lines group)
 *   [image:N]                 → inserts the Nth gallery image (1-based)
 *   [image:https://…]         → inserts an image straight from its URL
 *   blank line                → paragraph break
 * Inline **bold** is honoured inside paragraphs and list items.
 */
export function TutorialContent({ text, images }: TutorialContentProps) {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const blocks: ReactNode[] = [];
  let paragraph: string[] = [];
  let bullets: string[] = [];
  let numbers: string[] = [];
  let key = 0;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    blocks.push(
      <p key={key++} className={styles.paragraph}>
        {inline(paragraph.join(' '))}
      </p>,
    );
    paragraph = [];
  };
  const flushBullets = () => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul key={key++} className={styles.list}>
        {bullets.map((b, i) => (
          <li key={i}>{inline(b)}</li>
        ))}
      </ul>,
    );
    bullets = [];
  };
  const flushNumbers = () => {
    if (numbers.length === 0) return;
    blocks.push(
      <ol key={key++} className={styles.list}>
        {numbers.map((b, i) => (
          <li key={i}>{inline(b)}</li>
        ))}
      </ol>,
    );
    numbers = [];
  };
  const flushAll = () => {
    flushParagraph();
    flushBullets();
    flushNumbers();
  };

  for (const raw of lines) {
    const line = raw.trim();

    if (line === '') {
      flushAll();
      continue;
    }

    const imageMatch = /^\[image:(.+)\]$/.exec(line);
    if (imageMatch) {
      flushAll();
      const ref = imageMatch[1]!.trim();
      // A bare number points at a gallery image; otherwise only http(s)/data
      // URLs are honoured, so a stray token can never inject another scheme.
      const src = /^\d+$/.test(ref)
        ? images[Number(ref) - 1]
        : /^(https?:\/\/|data:image\/)/i.test(ref)
          ? ref
          : undefined;
      if (src) {
        blocks.push(
          <img
            key={key++}
            className={styles.figure}
            src={src}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
          />,
        );
      }
      continue;
    }

    if (line.startsWith('### ')) {
      flushAll();
      blocks.push(
        <h3 key={key++} className={styles.h3}>
          {inline(line.slice(4))}
        </h3>,
      );
      continue;
    }
    if (line.startsWith('## ')) {
      flushAll();
      blocks.push(
        <h2 key={key++} className={styles.h2}>
          {inline(line.slice(3))}
        </h2>,
      );
      continue;
    }
    if (line.startsWith('- ')) {
      flushParagraph();
      flushNumbers();
      bullets.push(line.slice(2));
      continue;
    }
    const orderedMatch = /^\d+\.\s+(.*)$/.exec(line);
    if (orderedMatch) {
      flushParagraph();
      flushBullets();
      numbers.push(orderedMatch[1] ?? '');
      continue;
    }

    flushBullets();
    flushNumbers();
    paragraph.push(line);
  }
  flushAll();

  return <div className={styles.content}>{blocks}</div>;
}

/** Splits a string on **bold** spans into text + <strong> nodes. */
function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={i}>{part.slice(2, -2)}</strong>;
    }
    return <span key={i}>{part}</span>;
  });
}
