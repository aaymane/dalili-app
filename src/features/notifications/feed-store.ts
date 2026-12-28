import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/storage';

type FeedState = {
  /** Ce qui a déjà été vu dans le fil : la pastille ne compte que le reste. */
  seen: string[];
  /** Ce que tu as écarté du doigt. */
  hidden: string[];
  markSeen: (ids: string[]) => void;
  hide: (id: string) => void;
  restore: (id: string) => void;
  reset: () => void;
};

/** Assez pour ne rien oublier d'utile, sans grossir pour toujours. */
const KEEP = 200;

export const useFeedStore = create<FeedState>()(
  persist(
    (set) => ({
      seen: [],
      hidden: [],
      markSeen: (ids) => set((s) => (ids.every((id) => s.seen.includes(id)) ? s : { seen: [...new Set([...s.seen, ...ids])].slice(-KEEP) })),
      hide: (id) => set((s) => ({ hidden: [...s.hidden.filter((x) => x !== id), id].slice(-KEEP) })),
      restore: (id) => set((s) => ({ hidden: s.hidden.filter((x) => x !== id) })),
      reset: () => set({ seen: [], hidden: [] }),
    }),
    { name: 'dalili.feed', storage: persistStorage, version: 1 },
  ),
);

/** Combien de nouvelles non vues : calculé une seule fois (`FeedWatcher`), lu par tous les en-têtes. */
export const useUnseen = create<{ count: number }>(() => ({ count: 0 }));
