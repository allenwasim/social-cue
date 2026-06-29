import { useEffect, useState } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { Button, Input, StampCard } from '@/components/ui';
import { useAuthContext } from '@/auth/useAuthContext';
import { usePricing } from '@/hooks/usePricing';
import { pricingSchema, type Pricing } from '@/lib/schemas';
import { fmtCurrency } from '@/lib/billing';
import styles from './PricingPage.module.css';

export function PricingPage() {
  const pricing = usePricing();
  const auth = useAuthContext();
  const isAdmin = auth.status.state === 'authed' && auth.status.user.role === 'admin';

  // Default the full-table rate to the legacy 2× board when a doc predates it.
  const fullDefault = pricing.boardFull ?? pricing.board * 2;
  const [draft, setDraft] = useState<Record<PriceKey, string>>({
    ps4: String(pricing.ps4),
    board: String(pricing.board),
    pool: String(pricing.pool),
    boardFull: String(fullDefault),
  });
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setDraft({
      ps4: String(pricing.ps4),
      board: String(pricing.board),
      pool: String(pricing.pool),
      boardFull: String(pricing.boardFull ?? pricing.board * 2),
    });
  }, [pricing.ps4, pricing.board, pricing.pool, pricing.boardFull]);

  const parsed = pricingSchema.safeParse({
    ps4: Number(draft.ps4),
    board: Number(draft.board),
    pool: Number(draft.pool),
    boardFull: Number(draft.boardFull),
  });

  const dirty =
    Number(draft.ps4) !== pricing.ps4 ||
    Number(draft.board) !== pricing.board ||
    Number(draft.pool) !== pricing.pool ||
    Number(draft.boardFull) !== fullDefault;

  async function save() {
    if (!parsed.success) return;
    setBusy(true);
    setError(null);
    try {
      await setDoc(doc(db, 'settings/pricing'), parsed.data);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save pricing.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.heading}>Pricing</h1>
        <p className={styles.lede}>
          Hourly rates. {isAdmin ? 'Edit and save.' : 'View only — ask an admin to make changes.'}
        </p>
      </header>

      <div className={styles.grid}>
        {(['ps4', 'board', 'pool', 'boardFull'] as const).map((key) => (
          <StampCard accent={accentFor(key)} key={key}>
            <p className={styles.label}>{labelFor(key)}</p>
            <p className={styles.current}>{fmtCurrency(currentFor(key, pricing))} / hour</p>
            <Input
              label="₹ per hour"
              value={draft[key]}
              inputMode="decimal"
              onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))}
              disabled={!isAdmin}
            />
          </StampCard>
        ))}
      </div>

      <p className={styles.note}>
        Each half of Board 1 bills at the <strong>board rate</strong>. The full Board 1 (when not
        split) bills at its own <strong>full-table rate</strong> above — set it to whatever you
        like.
      </p>

      {isAdmin ? (
        <div className={styles.actions}>
          {saved ? <span className={styles.saved}>Saved.</span> : null}
          {error ? (
            <span className={styles.error} role="alert">
              {error}
            </span>
          ) : null}
          <Button onClick={() => void save()} disabled={!dirty || !parsed.success || busy}>
            {busy ? 'Saving…' : 'Save changes'}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

type PriceKey = 'ps4' | 'board' | 'pool' | 'boardFull';

function labelFor(key: PriceKey): string {
  switch (key) {
    case 'ps4':
      return 'Private room';
    case 'board':
      return 'Board table';
    case 'pool':
      return 'Pool table';
    case 'boardFull':
      return 'Board 1 (full table)';
  }
}

function currentFor(key: PriceKey, pricing: Pricing): number {
  return key === 'boardFull' ? (pricing.boardFull ?? pricing.board * 2) : pricing[key];
}

function accentFor(key: PriceKey): 'purple' | 'orange' | 'green' | 'red' {
  switch (key) {
    case 'ps4':
      return 'purple';
    case 'board':
      return 'orange';
    case 'pool':
      return 'green';
    case 'boardFull':
      return 'red';
  }
}
