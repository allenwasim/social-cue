import { useState } from 'react';
import { canFlipTo } from '@/lib/tableMode';
import { useTableMode } from '@/hooks/useTableMode';
import { useAuthContext } from '@/auth/useAuthContext';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import type { Session } from '@/lib/schemas';
import styles from './TableModeSwitch.module.css';

interface TableModeSwitchProps {
  sessions: Map<string, Session>;
}

export function TableModeSwitch({ sessions }: TableModeSwitchProps) {
  const auth = useAuthContext();
  const { mode, setMode } = useTableMode();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signedIn = auth.status.state === 'authed';
  const target = mode === 'split' ? 'full' : 'split';
  const activeIds = [...sessions.keys()];
  const guard = canFlipTo(target, activeIds);
  const disabled = !signedIn || !guard.ok || busy;

  async function flip() {
    setError(null);
    setBusy(true);
    try {
      await setMode(target);
    } catch (err) {
      setError(
        err instanceof Error
          ? describeFirestoreError(err.message)
          : 'Could not change the table mode.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.wrap}>
      <div className={styles.label}>
        <strong>Board 1</strong>
        <span className={mode === 'split' ? styles.splitTag : styles.fullTag}>
          {mode === 'split' ? 'Split' : 'Full'}
        </span>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={mode === 'full'}
        aria-label={target === 'full' ? 'Merge Board 1 to one full table' : 'Split Board 1 in two'}
        className={`${styles.switch} ${mode === 'full' ? styles.switchOn : ''}`}
        onClick={() => void flip()}
        disabled={disabled}
        title={guard.ok ? undefined : guard.reason}
      >
        <span className={styles.knob} />
      </button>
      {!guard.ok ? (
        <p className={styles.hint} role="status">
          Switch when tables are free
        </p>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
