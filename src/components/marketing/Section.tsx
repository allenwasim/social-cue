import type { ReactNode } from 'react';
import clsx from 'clsx';
import { Reveal } from './Reveal';
import styles from './Section.module.css';

/** One of the stamp colours from the brand lockup. */
type SectionAccent = 'teal' | 'yellow' | 'green' | 'orange' | 'red' | 'purple';

interface SectionProps {
  /** Anchor target used by the site nav, e.g. "offerings". */
  id: string;
  /** Big Mexcellent numeral behind the title — pure decoration. */
  number: string;
  title: string;
  lede?: string;
  /** Alternate paper tint so adjacent sections read as separate sheets. */
  tone?: 'paper' | 'tint';
  /** Stamp colour for the numeral and title rule; defaults to brand maroon. */
  accent?: SectionAccent;
  children: ReactNode;
}

/** Shared shell for every website section: anchor, numbered heading, rhythm. */
export function Section({
  id,
  number,
  title,
  lede,
  tone = 'paper',
  accent,
  children,
}: SectionProps) {
  return (
    <section
      id={id}
      className={clsx(
        styles.section,
        tone === 'tint' && styles.tint,
        accent && styles[`accent-${accent}`],
      )}
    >
      <div className={styles.inner}>
        <Reveal>
          <header className={styles.heading}>
            <span className={styles.number} aria-hidden="true">
              {number}
            </span>
            <h2 className={styles.title}>{title}</h2>
            {lede ? <p className={styles.lede}>{lede}</p> : null}
          </header>
        </Reveal>
        {children}
      </div>
    </section>
  );
}
