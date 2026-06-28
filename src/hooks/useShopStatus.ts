import { useEffect, useState } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { shopStatusSchema } from '@/lib/schemas';

export interface UseShopStatusResult {
  open: boolean;
  loading: boolean;
  setOpen: (next: boolean) => Promise<void>;
}

export function useShopStatus(): UseShopStatusResult {
  const [open, setOpenLocal] = useState(true);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onSnapshot(doc(db, 'settings/shopStatus'), (snap) => {
      const parsed = shopStatusSchema.safeParse(snap.data());
      setOpenLocal(parsed.success ? parsed.data.open : true);
      setLoading(false);
    });
  }, []);

  return {
    open,
    loading,
    setOpen: async (next: boolean) => {
      await setDoc(doc(db, 'settings/shopStatus'), { open: next });
    },
  };
}
