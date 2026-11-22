import { StarIcon } from '@/components/brand';
import { GUEST_REVIEWS } from '@/lib/reviews';
import { VENUE_MAPS_URL } from '@/lib/venue';
import { CardCarousel } from './CardCarousel';
import { Reveal } from './Reveal';
import { Section, SectionHeading } from './Section';
import styles from './ReviewsSection.module.css';

function Stars({ rating }: { rating: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={`Rated ${rating} out of 5`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <StarIcon
          key={star}
          size={28}
          className={star <= rating ? styles.starOn : styles.starOff}
        />
      ))}
    </span>
  );
}

/** Real guest reviews from Google, as sticker cards in a swipe row. */
export function ReviewsSection() {
  return (
    <Section id="reviews" tone="tint" accent="rust">
      <Reveal>
        <SectionHeading sectionId="reviews" align="center">
          What <em>our guests</em> are saying…
        </SectionHeading>
      </Reveal>
      <Reveal delayMs={100}>
        <CardCarousel label="Guest reviews" className={styles.carousel}>
          {GUEST_REVIEWS.map((review) => (
            <figure key={review.name} className={styles.card}>
              <figcaption className={styles.name}>{review.name}</figcaption>
              <blockquote className={styles.quote}>
                <p>“{review.quote}”</p>
              </blockquote>
              <div className={styles.meta}>
                <Stars rating={review.rating} />
                <a
                  className={styles.source}
                  href={VENUE_MAPS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  On Google
                  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </a>
              </div>
            </figure>
          ))}
        </CardCarousel>
      </Reveal>
    </Section>
  );
}
