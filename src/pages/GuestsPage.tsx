import { useReadOnly } from '@/hooks/useReadOnly';
import { useMemo, useState } from 'react';
import { Button, ConfirmDialog, Input, StampCard } from '@/components/ui';
import { AddGuestForm } from '@/components/modals/AddGuestForm';
import { BottomSheet } from '@/components/ui';
import { useAuthContext } from '@/auth/useAuthContext';
import { useGuests } from '@/hooks/useGuests';
import { useSessions } from '@/hooks/useSessions';
import { dialNumber, downloadAllVCards } from '@/lib/vcard';
import type { Guest } from '@/lib/schemas';
import styles from './GuestsPage.module.css';

export function GuestsPage() {
  const readOnly = useReadOnly();
  const { guests, loading, addGuest, updateGuest, deleteGuest } = useGuests();
  const { sessions } = useSessions();
  const auth = useAuthContext();
  const isAdmin = auth.status.state === 'authed' && auth.status.user.role === 'admin';
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Guest | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Guest | null>(null);
  const [deleting, setDeleting] = useState(false);

  const activeGuestIds = useMemo(
    () => new Set([...sessions.values()].map((s) => s.guestId)),
    [sessions],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return guests;
    return guests.filter(
      (g) => g.name.toLowerCase().includes(q) || g.phone.toLowerCase().includes(q),
    );
  }, [guests, search]);

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteGuest(pendingDelete.id);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  }

  const hasActive = pendingDelete ? activeGuestIds.has(pendingDelete.id) : false;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.heading}>Guests</h1>
          <p className={styles.lede}>
            {loading ? 'Loading…' : `${guests.length} guest${guests.length === 1 ? '' : 's'}.`}
          </p>
        </div>
        <div className={styles.headerActions}>
          <Button
            variant="secondary"
            onClick={() => downloadAllVCards(guests)}
            disabled={guests.length === 0}
            title="Download a .vcf containing every guest — open it to import them all into your phone Contacts."
          >
            Save all to contacts
          </Button>
          {!readOnly ? <Button onClick={() => setAdding(true)}>Add guest</Button> : null}
        </div>
      </header>

      <Input
        placeholder="Search by name or phone"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className={styles.search}
      />

      <ul className={styles.list}>
        {filtered.length === 0 ? (
          <li className={styles.empty}>
            {search ? 'No matches.' : 'No guests yet. Add one to get started.'}
          </li>
        ) : null}
        {filtered.map((g) => (
          <li key={g.id}>
            <GuestRow
              guest={g}
              canDelete={isAdmin}
              onEdit={() => {
                if (!readOnly) setEditing(g);
              }}
              onDelete={() => setPendingDelete(g)}
            />
          </li>
        ))}
      </ul>

      <BottomSheet open={adding} onClose={() => setAdding(false)} title="Add guest">
        <AddGuestForm
          onCancel={() => setAdding(false)}
          onSubmit={addGuest}
          onAdded={() => setAdding(false)}
        />
      </BottomSheet>

      {editing ? (
        <EditGuestSheet
          guest={editing}
          onSave={(input) => updateGuest(editing.id, input)}
          onClose={() => setEditing(null)}
        />
      ) : null}

      <ConfirmDialog
        open={pendingDelete != null}
        title={pendingDelete ? `Delete ${pendingDelete.name}?` : ''}
        body={
          <>
            Only this contact will be removed. Past <strong>session log</strong> and{' '}
            <strong>accounts</strong> rows already store the guest&apos;s name and stay intact for
            reporting.
          </>
        }
        disabled={hasActive}
        disabledReason={
          hasActive
            ? 'This guest has an active session. Stop the session before deleting.'
            : undefined
        }
        busy={deleting}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}

interface GuestRowProps {
  guest: Guest;
  canDelete: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

function GuestRow({ guest, canDelete, onEdit, onDelete }: GuestRowProps) {
  const readOnly = useReadOnly();
  return (
    <StampCard accent="paper" padded={false} className={styles.row}>
      <div className={styles.rowBody}>
        <div className={styles.identity}>
          <p className={styles.name}>{guest.name}</p>
          {guest.email ? <p className={styles.email}>{guest.email}</p> : null}
        </div>
        <p className={styles.phone}>{guest.phone}</p>
        <div className={styles.actions}>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => dialNumber(guest.phone)}
            title="Opens your phone dialer — long-press the number there to save to contacts"
          >
            Call
          </Button>
          <Button size="sm" variant="ghost" onClick={onEdit} disabled={readOnly}>
            Edit
          </Button>
          {canDelete ? (
            <Button size="sm" variant="ghost" onClick={onDelete}>
              Delete
            </Button>
          ) : null}
        </div>
      </div>
    </StampCard>
  );
}

interface EditGuestSheetProps {
  guest: Guest;
  onSave: (input: { name: string; phone: string; email?: string }) => Promise<void>;
  onClose: () => void;
}

/** Corrects a guest's contact card; past log rows keep the name they stored. */
function EditGuestSheet({ guest, onSave, onClose }: EditGuestSheetProps) {
  const [name, setName] = useState(guest.name);
  const [phone, setPhone] = useState(guest.phone);
  const [email, setEmail] = useState(guest.email ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = name.trim().length > 0 && phone.trim().length > 0;

  async function save() {
    if (!valid) return;
    setBusy(true);
    setError(null);
    try {
      await onSave({
        name,
        phone,
        ...(email.trim() ? { email } : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the guest.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open onClose={onClose} title={`Edit · ${guest.name}`}>
      <div className={styles.editForm}>
        <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <Input
          label="Phone"
          value={phone}
          inputMode="tel"
          onChange={(e) => setPhone(e.target.value)}
        />
        <Input
          label="Email (optional)"
          value={email}
          inputMode="email"
          onChange={(e) => setEmail(e.target.value)}
        />
        {error ? (
          <p role="alert" className={styles.editError}>
            {error}
          </p>
        ) : null}
        <div className={styles.editActions}>
          <Button variant="ghost" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button onClick={() => void save()} disabled={!valid || busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
