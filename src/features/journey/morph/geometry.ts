import type { Rect } from './state';

export const CARD_PAD = 22;
export const SHEET_PAD = 24;
/** Le haut de la fiche sous la barre d'état : on voit l'accueil reculer derrière, comme une feuille iOS. */
export const SHEET_GAP = 10;
/** Du haut de la fiche au haut du titre : la poignée et la ligne du sigle et du statut. */
export const SHEET_TITLE_TOP = 66;
export const SHEET_RADIUS = 34;

/**
 * L'accueil recule quand la fiche s'ouvre : il rétrécit vers le centre de l'écran. Pour retomber exactement sur
 * la carte (même si elle a bougé pendant que la fiche était ouverte), on la remesure et on annule ce recul.
 * `s` est l'échelle lue sur la mesure elle-même (largeur mesurée / largeur au toucher) : selon la plateforme, la
 * mesure inclut ou non la transformation en cours, et le calcul reste juste dans les deux cas (s = 1 : identité).
 */
export const RECEDE = 0.06;
export function unrecede(r: Rect, screen: { width: number; height: number }, s: number): Rect {
  const cx = screen.width / 2;
  const cy = screen.height / 2;
  return { x: cx + (r.x - cx) / s, y: cy + (r.y - cy) / s, width: r.width / s, height: r.height / s };
}
