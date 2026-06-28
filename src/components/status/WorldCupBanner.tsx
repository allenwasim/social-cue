import { VENUE_CONTACT_DISPLAY, VENUE_CONTACT_TEL } from '@/lib/venue';
import styles from './WorldCupBanner.module.css';

/** Promo banner for the FIFA 2026 World Cup live-streaming nights. */
export function WorldCupBanner() {
  return (
    <section className={styles.banner} aria-label="FIFA 2026 World Cup live streaming">
      <img className={styles.image} src="/worldcup.jpg" alt="" />
      <div className={styles.body}>
        <p className={styles.kicker}>Live at The Social Cue</p>
        <h2 className={styles.title}>FIFA 2026 World Cup — streaming on the big screen</h2>
        <p className={styles.lede}>
          Catch every match with us. Book your spot or ask about a screening:
        </p>
        <a className={styles.call} href={VENUE_CONTACT_TEL}>
          Call {VENUE_CONTACT_DISPLAY}
        </a>
      </div>
    </section>
  );
}
