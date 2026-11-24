import { useEffect, useState } from 'react';
import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { gameSchema, type Game, type Scorer } from '@/lib/schemas';

export interface GameInput {
  name: string;
  description: string;
  images: string[];
  order?: number;
  calculator?: 'flip7';
  /** The game's score calculator; null removes it, undefined leaves it as is. */
  scorer?: Scorer | null;
}

export interface UseGamesResult {
  games: Game[];
  loading: boolean;
  addGame: (input: GameInput) => Promise<void>;
  updateGame: (id: string, input: GameInput) => Promise<void>;
  deleteGame: (id: string) => Promise<void>;
}

export function useGames(): UseGamesResult {
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onSnapshot(collection(db, 'games'), (snap) => {
      const next: Game[] = [];
      snap.forEach((d) => {
        const parsed = gameSchema.safeParse({ ...d.data(), id: d.id });
        if (parsed.success) next.push(parsed.data);
      });
      next.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
      setGames(next);
      setLoading(false);
    });
  }, []);

  return {
    games,
    loading,
    addGame: async ({ name, description, images, order = 0, calculator, scorer }) => {
      await addDoc(collection(db, 'games'), {
        name: name.trim(),
        description: description.trim(),
        images,
        order,
        ...(calculator ? { calculator } : {}),
        ...(scorer ? { scorer } : {}),
        createdAt: serverTimestamp(),
      });
    },
    updateGame: async (id, { name, description, images, order = 0, calculator, scorer }) => {
      await updateDoc(doc(db, 'games', id), {
        name: name.trim(),
        description: description.trim(),
        images,
        order,
        ...(calculator ? { calculator } : {}),
        ...(scorer === null ? { scorer: deleteField() } : scorer ? { scorer } : {}),
      });
    },
    deleteGame: async (id) => {
      await deleteDoc(doc(db, 'games', id));
    },
  };
}
