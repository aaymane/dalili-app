import { createContext, useContext, useMemo } from 'react';
import { create } from 'zustand';

import { makeT, type Lang, type LabT } from './copy';
import { buildScenario, type Scenario } from './scenario';

/** Les trois directions explorées. */
export type Direction = 'a' | 'b' | 'c';

type LabState = {
  direction: Direction | null;
  lang: Lang;
  fps: boolean;
  /** Étapes cochées pendant l'essai (en plus de la situation de départ). En mémoire seulement, jamais envoyées. */
  done: string[];
  checked: string[];
  setDirection: (d: Direction | null) => void;
  setLang: (l: Lang) => void;
  toggleFps: () => void;
  markDone: (id: string) => void;
  undoDone: (id: string) => void;
  toggleNeed: (label: string) => void;
  reset: () => void;
};

/** État du labo : local, non persistant, isolé des stores de l'app (parcours, profil, coffre). */
export const useLab = create<LabState>((set) => ({
  direction: null,
  lang: 'fr',
  fps: false,
  done: [],
  checked: [],
  setDirection: (direction) => set({ direction }),
  setLang: (lang) => set({ lang }),
  toggleFps: () => set((s) => ({ fps: !s.fps })),
  markDone: (id) => set((s) => (s.done.includes(id) ? s : { done: [...s.done, id] })),
  undoDone: (id) => set((s) => ({ done: s.done.filter((x) => x !== id) })),
  toggleNeed: (label) => set((s) => ({ checked: s.checked.includes(label) ? s.checked.filter((x) => x !== label) : [...s.checked, label] })),
  reset: () => set({ done: [], checked: [] }),
}));

export type LabContextValue = { lang: Lang; rtl: boolean; t: LabT; s: Scenario };

export const LabContext = createContext<LabContextValue | null>(null);

/** Langue, sens de lecture, textes et situation du prototype en cours. */
export function useLabContext() {
  const v = useContext(LabContext);
  if (!v) throw new Error('useLabContext hors du labo');
  return v;
}

/** Calcule la situation à partir de l'état du labo (sélection brute, puis calcul hors du sélecteur). */
export function useLabValue(): LabContextValue {
  const lang = useLab((s) => s.lang);
  const done = useLab((s) => s.done);
  const checked = useLab((s) => s.checked);
  return useMemo(() => ({ lang, rtl: lang === 'ar', t: makeT(lang), s: buildScenario(done, checked) }), [lang, done, checked]);
}
