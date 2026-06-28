import { FloorPlan } from '@/components/floor';
import { TableModeSwitch } from '@/components/floor/TableModeSwitch';
import { ShopToggle } from '@/components/floor/ShopToggle';
import { usePricing } from '@/hooks/usePricing';
import { useSessions } from '@/hooks/useSessions';
import { useTableMode } from '@/hooks/useTableMode';
import { useUIStore } from '@/store/useUIStore';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import styles from './FloorPage.module.css';

export function FloorPage() {
  const pricing = usePricing();
  const { sessions, error } = useSessions();
  const { mode } = useTableMode();
  const openStation = useUIStore((s) => s.openStation);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Floor</h1>
          <p className={styles.lede}>Tap any station to start, manage, or close a session.</p>
        </div>
        <div className={styles.controls}>
          <ShopToggle />
          <TableModeSwitch sessions={sessions} />
        </div>
      </header>

      {error ? <p className={styles.error}>{describeFirestoreError(error)}</p> : null}

      <FloorPlan
        pricing={pricing}
        sessions={sessions}
        tableMode={mode}
        onOpenStation={openStation}
      />
    </div>
  );
}
