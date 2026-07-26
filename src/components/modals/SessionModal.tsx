import { useState } from 'react';
import { BottomSheet } from '@/components/ui';
import { useGuests } from '@/hooks/useGuests';
import { usePricing } from '@/hooks/usePricing';
import { useSessionDoc } from '@/hooks/useSessionDoc';
import { useSessions } from '@/hooks/useSessions';
import { useStockItems } from '@/hooks/useStockItems';
import { useTableMode } from '@/hooks/useTableMode';
import { useUIStore } from '@/store/useUIStore';
import { getStation, visibleStations, type StationDef } from '@/lib/stations';
import {
  addExtra,
  addTable,
  checkoutSession,
  closeTable,
  moveSession,
  removeExtra,
  resumeSession,
  startSession,
  stopSession,
} from '@/lib/sessionActions';
import { addStockExtra } from '@/lib/stockActions';
import type { Guest, Pricing, Session, StockItem, TableMode } from '@/lib/schemas';
import { describeFirestoreError } from '@/lib/firestoreErrors';
import type { MoveTarget } from './ActiveSessionPanel';
import { GuestPicker } from './GuestPicker';
import { PartialStopPanel } from './PartialStopPanel';
import { AddGuestForm } from './AddGuestForm';
import { ActiveSessionPanel } from './ActiveSessionPanel';
import { CheckoutPanel } from './CheckoutPanel';

/**
 * Mounted on the floor at all times, so it must not hold subscriptions while
 * closed: the guest list alone grows forever and was being re-read on every
 * floor view. The data hooks live in the inner component, which only mounts
 * once a station is actually open.
 */
export function SessionModal() {
  const activeStationId = useUIStore((s) => s.activeStationId);
  if (!activeStationId) return null;
  const station = getStation(activeStationId);
  if (!station) return null;
  return <SessionModalData station={station} />;
}

function SessionModalData({ station }: { station: StationDef }) {
  const activeStationId = station.id;
  const openStation = useUIStore((s) => s.openStation);
  const close = useUIStore((s) => s.closeStation);
  const { session } = useSessionDoc(activeStationId);
  const { sessions } = useSessions();
  const pricing = usePricing();
  const { mode } = useTableMode();
  const guestsHook = useGuests();
  const { items: stockItems } = useStockItems();

  // Stations the current session could move to or add, respecting the large
  // board's split/full mode. Occupied ones stay in the list (disabled) so
  // staff can see WHY a table isn't offered instead of it silently missing.
  const moveTargets = visibleStations(mode)
    .filter((s) => s.id !== activeStationId)
    .map((station) => ({ station, occupied: sessions.has(station.id) }));

  // Every table of this party (a lone table is a party of one) — grouped
  // tables stop, resume and settle together.
  const groupSessions =
    session?.groupId != null
      ? [...sessions.values()].filter((s) => s.groupId === session.groupId)
      : session
        ? [session]
        : [];
  const linkedStationIds = groupSessions
    .filter((s) => s.stationId !== station.id)
    .map((s) => s.stationId);

  return (
    <SessionModalBody
      station={station}
      session={session}
      groupSessions={groupSessions}
      linkedStationIds={linkedStationIds}
      pricing={pricing}
      tableMode={mode}
      guests={guestsHook.guests}
      moveTargets={moveTargets}
      stockItems={stockItems}
      addGuest={guestsHook.addGuest}
      onMoved={openStation}
      onClose={close}
    />
  );
}

interface SessionModalBodyProps {
  station: StationDef;
  session: Session | undefined;
  groupSessions: Session[];
  linkedStationIds: string[];
  pricing: Pricing;
  tableMode: TableMode;
  guests: Guest[];
  moveTargets: MoveTarget[];
  stockItems: StockItem[];
  addGuest: (input: { name: string; phone: string; email?: string }) => Promise<Guest>;
  onMoved: (stationId: string) => void;
  onClose: () => void;
}

function SessionModalBody({
  station,
  session,
  groupSessions,
  linkedStationIds,
  pricing,
  tableMode,
  guests,
  moveTargets,
  stockItems,
  addGuest,
  onMoved,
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
          groupSessions={groupSessions}
          moveTargets={moveTargets}
          stockItems={stockItems}
          onAddExtra={(item) => addExtra(station.id, item)}
          onAddStock={(item) => addStockExtra(station.id, item)}
          onRemoveExtra={(id) => removeExtra(station.id, id)}
          onStop={() => stopSession({ stationId: station.id, linkedStationIds })}
          onCloseTable={async () => {
            // Bank this table onto the party's leading still-active table.
            const target = groupSessions
              .filter((s) => s.stationId !== station.id && s.status === 'active')
              .sort(
                (a, b) =>
                  Number(b.groupPrimary === true) - Number(a.groupPrimary === true) ||
                  a.startTime.toMillis() - b.startTime.toMillis(),
              )[0];
            if (!target) throw new Error('No other table of this party is still running');
            await closeTable({ stationId: station.id, intoStationId: target.stationId });
            onClose();
          }}
          onMove={async (toStationId) => {
            await moveSession({ fromStationId: station.id, toStationId, pricing });
            onMoved(toStationId);
          }}
          onAddTable={(toStationId) =>
            addTable({ fromStationId: station.id, toStationId, pricing })
          }
        />
      ) : groupSessions.some((s) => s.status === 'active') ? (
        <PartialStopPanel
          session={session}
          groupSessions={groupSessions}
          onResume={() => resumeSession(station.id)}
          onClose={onClose}
        />
      ) : (
        <CheckoutPanel
          session={session}
          linkedSessions={groupSessions.filter((s) => s.stationId !== station.id)}
          stockItems={stockItems}
          onAddStock={(item) => addStockExtra(station.id, item)}
          onResume={() => resumeSession(station.id, linkedStationIds)}
          onCheckout={async ({
            payment,
            payLater,
            finalBill,
            cashAmount,
            onlineAmount,
            remark,
          }) => {
            await checkoutSession({
              stationId: station.id,
              linkedStationIds,
              ...(payment ? { payment } : {}),
              ...(payLater ? { payLater } : {}),
              finalBill,
              ...(cashAmount != null ? { cashAmount } : {}),
              ...(onlineAmount != null ? { onlineAmount } : {}),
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
