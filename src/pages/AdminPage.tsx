import { useState } from 'react';
import { Button, Input, StampCard, StampPill } from '@/components/ui';
import { useAuthContext } from '@/auth/useAuthContext';
import { useWhitelist } from '@/hooks/useWhitelist';
import { useUsers } from '@/hooks/useUsers';
import { useSessions } from '@/hooks/useSessions';
import { useTableMode } from '@/hooks/useTableMode';
import { canFlipTo } from '@/lib/tableMode';
import type { User } from '@/lib/schemas';
import styles from './AdminPage.module.css';

const SEED_ADMIN_EMAIL = 'socialcuecalicut@gmail.com';

export function AdminPage() {
  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.heading}>Admin</h1>
        <p className={styles.lede}>
          Manage who has access and recover the floor if something gets stuck.
        </p>
      </header>

      <AdminsCard />
      <WhitelistCard />
      <TableModeOverrideCard />
    </div>
  );
}

function AdminsCard() {
  const auth = useAuthContext();
  const { users, setRole } = useUsers();
  const selfUid = auth.status.state === 'authed' ? auth.status.user.uid : null;

  return (
    <StampCard accent="paper">
      <h2 className={styles.sectionHeading}>Admins, staff & shareholders</h2>
      <p className={styles.sectionLede}>
        Assign admin, staff, or shareholder (view only) access. The seed admin ({SEED_ADMIN_EMAIL})
        cannot be demoted from the UI.
      </p>
      <ul className={styles.userList}>
        {users.map((u) => (
          <UserRow
            key={u.uid}
            user={u}
            isSelf={u.uid === selfUid}
            onSetRole={(role) => setRole(u.uid, role)}
          />
        ))}
      </ul>
    </StampCard>
  );
}

interface UserRowProps {
  user: User;
  isSelf: boolean;
  onSetRole: (role: 'staff' | 'admin' | 'shareholder') => Promise<void>;
}

function UserRow({ user, isSelf, onSetRole }: UserRowProps) {
  const [busy, setBusy] = useState(false);
  const isSeed = user.email.toLowerCase() === SEED_ADMIN_EMAIL;
  const target: 'staff' | 'admin' | 'shareholder' = user.role === 'admin' ? 'staff' : 'admin';

  async function flip() {
    setBusy(true);
    try {
      await onSetRole(target);
    } finally {
      setBusy(false);
    }
  }

  return (
    <li className={styles.userRow}>
      <div className={styles.userIdentity}>
        <p className={styles.userEmail}>
          {user.email}
          {isSelf ? <span className={styles.selfTag}> · you</span> : null}
        </p>
        {user.displayName ? <p className={styles.userName}>{user.displayName}</p> : null}
      </div>
      <div className={styles.rowActions}>
        <Button
          size="sm"
          variant="secondary"
          disabled={busy || isSeed}
          onClick={() => {
            setBusy(true);
            void onSetRole(user.role === 'shareholder' ? 'staff' : 'shareholder').finally(() =>
              setBusy(false),
            );
          }}
        >
          {user.role === 'shareholder' ? 'Make staff' : 'Make shareholder (view only)'}
        </Button>
        <StampPill tone={user.role === 'admin' ? 'info' : 'neutral'}>{user.role}</StampPill>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => void flip()}
          disabled={busy || (isSeed && target === 'staff')}
          title={
            isSeed && target === 'staff' ? 'Seed admin cannot be demoted from the UI' : undefined
          }
        >
          {busy ? '…' : target === 'admin' ? 'Promote to admin' : 'Demote to staff'}
        </Button>
      </div>
    </li>
  );
}

function WhitelistCard() {
  const { emails, addEmail, removeEmail } = useWhitelist();
  const [newEmail, setNewEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const { users } = useUsers();
  const signedInEmails = new Set(users.map((u) => u.email.toLowerCase()));

  async function add() {
    setError(null);
    setBusy(true);
    try {
      await addEmail(newEmail);
      setNewEmail('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <StampCard accent="paper">
      <h2 className={styles.sectionHeading}>Allowed emails</h2>
      <p className={styles.sectionLede}>
        Only listed emails can sign in. New users land as staff; promote them above.
      </p>

      <div className={styles.addRow}>
        <Input
          placeholder="someone@example.com"
          value={newEmail}
          onChange={(e) => setNewEmail(e.target.value)}
        />
        <Button onClick={() => void add()} disabled={busy || newEmail.trim().length === 0}>
          Add email
        </Button>
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}

      <ul className={styles.whitelist}>
        {emails.map((email) => {
          const signedIn = signedInEmails.has(email.toLowerCase());
          return (
            <li key={email}>
              <span className={styles.wlEmail}>{email}</span>
              <div className={styles.rowActions}>
                <StampPill tone={signedIn ? 'available' : 'neutral'}>
                  {signedIn ? 'signed in' : 'pending'}
                </StampPill>
                <Button size="sm" variant="ghost" onClick={() => void removeEmail(email)}>
                  Remove
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </StampCard>
  );
}

function TableModeOverrideCard() {
  const { sessions } = useSessions();
  const { mode, setMode } = useTableMode();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const target = mode === 'split' ? 'full' : 'split';
  const guard = canFlipTo(target, sessions.keys());

  async function force() {
    setError(null);
    setBusy(true);
    try {
      await setMode(target);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the mode.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <StampCard accent="orange">
      <h2 className={styles.sectionHeading}>Large board mode override</h2>
      <p className={styles.sectionLede}>
        Emergency switch for Board 1 — use only if the floor UI is stuck. Currently{' '}
        <strong>{mode}</strong>.
      </p>
      {!guard.ok ? <p className={styles.warn}>{guard.reason}</p> : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <Button variant="secondary" onClick={() => void force()} disabled={busy || !guard.ok}>
        {busy ? 'Switching…' : `Switch to ${target}`}
      </Button>
    </StampCard>
  );
}
