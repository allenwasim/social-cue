import { useState } from 'react';
import { useShopStatus } from '@/hooks/useShopStatus';
import styles from './ShopToggle.module.css';

/**
 * Open/closed switch for the venue. Available to every signed-in staff
 * member; the public status page shows a "closed" screen while off.
 */
export function ShopToggle() {
  const { open, loading, setOpen } = useShopStatus();
  const [busy, setBusy] = useState(false);

  async function flip() {
    setBusy(true);
    try {
      await setOpen(!open);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.label}>
        <strong>Shop</strong>
        <span className={open ? styles.openTag : styles.closedTag}>{open ? 'Open' : 'Closed'}</span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={open}
        aria-label={open ? 'Close the shop' : 'Open the shop'}
        className={`${styles.switch} ${open ? styles.switchOn : ''}`}
        onClick={() => void flip()}
        disabled={loading || busy}
      >
        <span className={styles.knob} />
      </button>
    </div>
  );
}
