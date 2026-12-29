/** Hauteur d'immeuble la plus grande (px). */
export const TOWER_MAX = 176;
/** Sous ce montant, l'échelle ne grossit plus : une petite dépense ne se fait pas passer pour une grande. */
const FLOOR = 420;
const MIN = 10;

/** Un montant en hauteur d'immeuble. Proportionnel : deux fois plus cher = deux fois plus haut (sauf les tout petits, à 10 px). */
export const towerHeight = (value: number, max: number) => (value <= 0 ? 0 : Math.max(MIN, (value / Math.max(FLOOR, max)) * TOWER_MAX));

/** La part d'une dépense dans le mois, en pour cent. */
export const shareOf = (value: number, total: number) => (total > 0 ? Math.round((value / total) * 100) : 0);
