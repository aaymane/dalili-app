import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '@/lib/storage';

type State = { kept: string[]; keep: (id: string) => void; drop: (id: string) => void; reset: () => void };

/** « Ma sélection » : les mentors gardés de côté avant d'en choisir un. Reste sur ce téléphone, personne ne la voit. */
export const useShortlist = create<State>()(
  persist(
    (set) => ({
      kept: [],
      keep: (id) => set((s) => (s.kept.includes(id) ? s : { kept: [...s.kept, id] })),
      drop: (id) => set((s) => (s.kept.includes(id) ? { kept: s.kept.filter((x) => x !== id) } : s)),
      reset: () => set({ kept: [] }),
    }),
    { name: 'dalili.shortlist', storage: persistStorage, version: 1 },
  ),
);
