import { useState } from 'react';
import { BottomSheet } from '@/components/ui';
import { useGuests } from '@/hooks/useGuests';
import { usePricing } from '@/hooks/usePricing';
import { useSessionDoc } from '@/hooks/useSessionDoc';
import { useTableMode } from '@/hooks/useTableMode';
import { useUIStore } from '@/store/useUIStore';
import { getStation, type StationDef } from '@/lib/stations';
import {
  addExtra,
  checkoutSession,
  removeExtra,
  resumeSession,
  startSession,
  stopSession,
} from '@/lib/sessionActions';
import type { Guest, Pricing, Session, TableMode } from '@/lib/schemas';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import { GuestPicker } from './GuestPicker';
import { AddGuestForm } from './AddGuestForm';
import { ActiveSessionPanel } from './ActiveSessionPanel';
import { CheckoutPanel } from './CheckoutPanel';

export function SessionModal() {
  const activeStationId = useUIStore((s) => s.activeStationId);
  const close = useUIStore((s) => s.closeStation);
  const { session } = useSessionDoc(activeStationId);
  const pricing = usePricing();
  const { mode } = useTableMode();
  const guestsHook = useGuests();

  if (!activeStationId) return null;
  const station = getStation(activeStationId);
  if (!station) return null;

  return (
    <SessionModalBody
      station={station}
      session={session}
      pricing={pricing}
      tableMode={mode}
      guests={guestsHook.guests}
      addGuest={guestsHook.addGuest}
      onClose={close}
    />
  );
}

interface SessionModalBodyProps {
  station: StationDef;
  session: Session | undefined;
  pricing: Pricing;
  tableMode: TableMode;
  guests: Guest[];
  addGuest: (input: { name: string; phone: string; email?: string }) => Promise<Guest>;
  onClose: () => void;
}

function SessionModalBody({
  station,
  session,
  pricing,
  tableMode,
  guests,
  addGuest,
  onClose,
}: SessionModalBodyProps) {
  const [addingNew, setAddingNew] = useState<{ name: string; phone: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = session ? station.label : `Start session · ${station.label}`;

  async function start(guest: Guest) {
    setError(null);
    setBusy(true);
    try {
      await startSession({
        stationId: station.id,
        guestId: guest.id,
        guestName: guest.name,
        ...(guest.phone ? { guestPhone: guest.phone } : {}),
        pricing,
      });
      setAddingNew(null);
    } catch (err) {
      setError(
        err instanceof Error ? describeFirestoreError(err.message) : 'Could not start session',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <BottomSheet open onClose={onClose} title={title}>
      {error ? (
        <p role="alert" style={{ color: 'var(--color-stamp-red)' }}>
          {error}
        </p>
      ) : null}

      {!session ? (
        addingNew ? (
          <AddGuestForm
            initialName={addingNew.name}
            initialPhone={addingNew.phone}
            onCancel={() => setAddingNew(null)}
            onSubmit={addGuest}
            onAdded={(g) => void start(g)}
          />
        ) : (
          <GuestPicker
            guests={guests}
            onPick={(g) => void start(g)}
            onAddNew={setAddingNew}
            busy={busy}
          />
        )
      ) : session.status === 'active' ? (
        <ActiveSessionPanel
          session={session}
          onAddExtra={(item) => addExtra(station.id, item)}
          onRemoveExtra={(id) => removeExtra(station.id, id)}
          onStop={() => stopSession({ stationId: station.id })}
        />
      ) : (
        <CheckoutPanel
          session={session}
          onResume={() => resumeSession(station.id)}
          onCheckout={async ({ payment, finalBill, remark }) => {
            await checkoutSession({
              stationId: station.id,
              payment,
              finalBill,
              remark,
              ...(station.isLarge ? { tableMode } : {}),
            });
            onClose();
          }}
          onCancel={onClose}
        />
      )}
    </BottomSheet>
  );
}
