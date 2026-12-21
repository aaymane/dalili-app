import { useEffect } from 'react';
import { create } from 'zustand';

/** Où en est l'aube (0 → 1). Elle suit la vraie progression du parcours : plus tu avances, plus le jour se lève. */
export const useDawn = create<{ dawn: number; setDawn: (v: number) => void }>((set) => ({
  dawn: 0.3,
  setDawn: (dawn) => set((s) => (Math.abs(s.dawn - dawn) < 0.001 ? s : { dawn })),
}));

/** À poser dans l'espace étudiant : relie la progression réelle à la lumière de tous les écrans. */
export function useSyncDawn(progress: number) {
  const setDawn = useDawn((s) => s.setDawn);
  useEffect(() => setDawn(Math.min(1, Math.max(0, progress))), [progress, setDawn]);
}
