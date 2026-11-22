/**
 * Colours for the public floor drawings, all from the brand palette. The
 * staff floor keeps its own drawings in src/components/floor/svg.
 */
export const ART = {
  paper: 'var(--color-paper)',
  charcoal: 'var(--color-brand-charcoal)',
  maroonDeep: 'var(--color-brand-maroon-deep)',
  marigold: 'var(--color-brand-marigold)',
  rust: 'var(--color-brand-rust)',
  crimson: 'var(--color-brand-crimson)',
  teal: 'var(--color-brand-teal)',
  olive: 'var(--color-brand-olive)',
  /** Tabletop wood: golden brown, kept clear of the red that means "in use". */
  wood: 'color-mix(in srgb, var(--color-brand-maroon) 50%, var(--color-brand-marigold))',
} as const;
