import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { guestSchema, type Guest } from '@/lib/schemas';

export interface CreateGuestInput {
  name: string;
  phone: string;
  email?: string;
}

export interface UseGuestsResult {
  guests: Guest[];
  loading: boolean;
  addGuest: (input: CreateGuestInput) => Promise<Guest>;
  updateGuest: (id: string, input: CreateGuestInput) => Promise<void>;
  deleteGuest: (id: string) => Promise<void>;
}

export function useGuests(): UseGuestsResult {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'guests'), orderBy('name'));
    return onSnapshot(q, (snap) => {
      const next: Guest[] = [];
      snap.forEach((d) => {
        const parsed = guestSchema.safeParse({ ...d.data(), id: d.id });
        if (parsed.success) next.push(parsed.data);
      });
      setGuests(next);
      setLoading(false);
    });
  }, []);

  return {
    guests,
    loading,
    addGuest: async ({ name, phone, email }) => {
      const docRef = await addDoc(collection(db, 'guests'), {
        name: name.trim(),
        phone: phone.trim(),
        ...(email?.trim() ? { email: email.trim() } : {}),
        createdAt: serverTimestamp(),
      });
      return {
        id: docRef.id,
        name: name.trim(),
        phone: phone.trim(),
        ...(email?.trim() ? { email: email.trim() } : {}),
        createdAt: Timestamp.now(),
      };
    },
    updateGuest: async (id, { name, phone, email }) => {
      await updateDoc(doc(db, 'guests', id), {
        name: name.trim(),
        phone: phone.trim(),
        email: email?.trim() ? email.trim() : deleteField(),
      });
    },
    deleteGuest: async (id) => {
      await deleteDoc(doc(db, 'guests', id));
    },
  };
}
