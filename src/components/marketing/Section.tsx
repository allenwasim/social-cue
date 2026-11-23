import type { ReactNode } from 'react';
import clsx from 'clsx';
import { SymbolPrint } from '@/components/brand';
import styles from './Section.module.css';

/** Surface colour of a website section. */
export type SectionTone = 'paper' | 'tint' | 'teal' | 'crimson';

/**
 * The stamp colour a section owns: its heading highlight and in-section
 * accents. Paper sections use rust, olive or teal — crimson is too close to
 * the maroon headline to read as a highlight, and marigold fails contrast on
 * paper (teal and crimson bands get marigold automatically).
 */
export type SectionAccent = 'rust' | 'olive' | 'teal';

interface SectionProps {
  /** Anchor target used by the site nav, e.g. "play". The heading inside gets `${id}-title`. */
  id: string;
  tone?: SectionTone;
  accent?: SectionAccent;
  /**
   * A faint print of the logo's symbols behind the content — maroon on
   * paper, paper on the teal and crimson bands. 'fade-top' fades it in from
   * the top edge, for a band that starts under something without a print.
   */
  print?: boolean | 'fade-top';
  /**
   * Fill the screen below the floating header exactly, with the last child
   * taking whatever height the heading leaves — for content that should be
   * seen whole without scrolling.
   */
  fill?: boolean;
  className?: string | undefined;
  children: ReactNode;
}

/** Shared shell for every website section: anchor, surface colour, accent, rhythm. */
export function Section({
  id,
  tone = 'paper',
  accent,
  print = false,
  fill = false,
  className,
  children,
}: SectionProps) {
  const onColour = tone === 'teal' || tone === 'crimson';
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={clsx(
        styles.section,
        styles[`tone-${tone}`],
        accent && styles[`accent-${accent}`],
        print && styles.printed,
        fill && styles.fill,
        className,
      )}
    >
      {print ? (
        <SymbolPrint ink={onColour ? 'paper' : 'maroon'} fadeTop={print === 'fade-top'} />
      ) : null}
      <div className={styles.inner}>{children}</div>
    </section>
  );
}

interface SectionHeadingProps {
  /** The owning section's id; the heading becomes `${sectionId}-title`. */
  sectionId: string;
  /** Wrap the highlighted words in <em> — they take the section's accent colour. */
  children: ReactNode;
  lede?: ReactNode;
  align?: 'start' | 'center';
  /** 1 when the section is the whole page (the games shelf); 2 everywhere else. */
  level?: 1 | 2;
  className?: string | undefined;
}

/** Two-tone marquee heading, the way every section opens. */
export function SectionHeading({
  sectionId,
  children,
  lede,
  align = 'start',
  level = 2,
  className,
}: SectionHeadingProps) {
  const Heading = level === 1 ? 'h1' : 'h2';
  return (
    <header className={clsx(styles.heading, align === 'center' && styles.center, className)}>
      <Heading id={`${sectionId}-title`} className={styles.title}>
        {children}
      </Heading>
      {lede ? <p className={styles.lede}>{lede}</p> : null}
    </header>
  );
}
