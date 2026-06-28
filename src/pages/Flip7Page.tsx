import { Flip7Calculator } from '@/components/flip7/Flip7Calculator';
import { FLIP7_WINNING_SCORE } from '@/lib/flip7';
import styles from './Flip7Page.module.css';

export function Flip7Page() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Flip 7 · Score calculator</h1>
          <p className={styles.lede}>
            First to {FLIP7_WINNING_SCORE} points wins. Enter each player&apos;s round total and add
            it up.
          </p>
        </div>
      </header>

      <Flip7Calculator />
    </div>
  );
}
