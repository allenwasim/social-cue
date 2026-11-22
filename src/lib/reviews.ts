/** One guest review, quoted from the venue's Google listing. */
export interface GuestReview {
  /** As shown on Google, shortened to first name and initial where there is a surname. */
  name: string;
  /** Out of 5. */
  rating: number;
  /** Verbatim; "…" marks a cut. */
  quote: string;
}

/**
 * Hand-picked from Google reviews (November 2026). Keep quotes verbatim —
 * only trim, and mark every cut with an ellipsis.
 */
export const GUEST_REVIEWS: readonly GuestReview[] = [
  {
    name: 'Shabir H.',
    rating: 5,
    quote:
      'Social Cue is easily one of the best spots in town for a night out. The ambience is fantastic, upscale yet totally welcoming and relaxed. Their pool tables are in pristine condition…',
  },
  {
    name: 'Ashmil S.',
    rating: 5,
    quote:
      'Great place to hang out with friends! The board games collection is excellent, and the billiards tables are well maintained. … Friendly staff and a great overall experience.',
  },
  {
    name: 'Adil M.',
    rating: 5,
    quote:
      'The best place to hang out with your homies. They have a huge collection of board and card games. Unmatched Vibeesssss',
  },
  {
    name: 'Mohdnazr',
    rating: 5,
    quote:
      'Really enjoyed playing here! Great tables, nice atmosphere, and good service. Perfect place to chill and play some billiards with friends',
  },
];
