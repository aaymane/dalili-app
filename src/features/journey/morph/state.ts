import { makeMutable } from 'react-native-reanimated';
import { create } from 'zustand';

import type { Step } from '../steps';

/** Un rectangle en points, dans le repère de la fenêtre (celui de `measureInWindow`). */
export type Rect = { x: number; y: number; width: number; height: number };

/**
 * Le geste signature : une démarche s'ouvre depuis sa carte. 0 = la carte sur l'accueil, 1 = la fiche posée.
 * Une seule valeur partagée (thread de l'interface) que lisent l'accueil (qui recule), la carte (qui s'efface
 * derrière la fiche) et la fiche elle-même : tout bouge ensemble, image par image.
 */
export const morphProgress = makeMutable(0);

/** Ce qui ouvre la fiche : la démarche, et où étaient la carte et son titre au moment du toucher. */
export type MorphOrigin = {
  id: string;
  step: Step;
  card: Rect;
  title: Rect;
  radius: number;
  upcomingIndex?: number;
  /** Couleur d'une carte sombre d'où sort la fiche (son titre est blanc) ; sans elle, la carte suivante est claire. */
  tint?: string;
  measure: () => Promise<{ card: Rect; title: Rect } | null>;
};

type MorphState = {
  open: MorphOrigin | null;
  /**
   * La démarche vient d'être validée depuis la fiche. L'accueil garde son titre tant que la fiche se referme
   * (elle doit retomber sur la même carte), puis fait avancer le chemin et efface ce marqueur.
   */
  advance: string | null;
  start: (origin: MorphOrigin) => void;
  finish: (validated: boolean) => void;
  clearAdvance: () => void;
};

export const useMorph = create<MorphState>()((set) => ({
  open: null,
  advance: null,
  start: (origin) => set((s) => (s.open ? s : { open: origin, advance: null })),
  finish: (validated) => set((s) => ({ open: null, advance: validated && s.open && s.open.upcomingIndex === undefined ? s.open.id : null })),
  clearAdvance: () => set({ advance: null }),
}));

/** La fiche ouverte se referme (bouton retour, validation, autre écran demandé) : la fiche l'enregistre ici. */
let closer: ((then?: () => void) => void) | null = null;
export function registerCloser(fn: typeof closer) {
  closer = fn;
  return () => {
    if (closer === fn) closer = null;
  };
}
export function closeMorph(then?: () => void) {
  if (closer) closer(then);
  else then?.();
}

/**
 * Développement seulement : rejoue le geste sans doigt, pour les captures automatiques du simulateur.
 * `exp://…/--/?geste=ouvrir&n=1` ouvre la fiche ; `geste=fermer` l'ouvre puis la referme ; `geste=valider` l'ouvre
 * puis coche « C'est fait ». Le chemin du code est celui du doigt (mesure, ouverture, fermeture), seul le toucher
 * est simulé. À retirer avec dev-profil.
 */
export const devGesture: { after: 'fermer' | 'valider' | null; n: string | null; slow: number } = { after: null, n: null, slow: 1 };
/** Une durée du geste, ralentie en développement (`&lent=8`) pour photographier chaque phase. 1 en production. */
export const ms = (d: number) => d * devGesture.slow;
