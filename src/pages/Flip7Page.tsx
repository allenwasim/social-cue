import { ScoreCalculator } from '@/components/scorer/ScoreCalculator';
import { describeScorer } from '@/lib/scorer';
import { FLIP7_SCORER } from '@/lib/scorerPresets';
import styles from './Flip7Page.module.css';

export function Flip7Page() {
  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.heading}>Flip 7 · Score calculator</h1>
        <p className={styles.lede}>
          {describeScorer(FLIP7_SCORER)} Enter each player&apos;s round total and add it up.
        </p>
      </header>

      <ScoreCalculator scorer={FLIP7_SCORER} />
    </div>
  );
}
