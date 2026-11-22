/**
 * SVG transform that swaps x and y. A drawing made tall (e.g. 100 × 200) and
 * wrapped in it fits a wide viewBox (200 × 100) — the table turned on its
 * side, so each top-down drawing is written once for both orientations.
 */
export const TRANSPOSE = 'matrix(0 1 1 0 0 0)';
