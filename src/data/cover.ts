/** La couverture par défaut d'un groupe ou d'un événement sans photo : l'émeraude à veines de cuivre. */
export const DEFAULT_COVER = ['#22C55E', '#14532D'] as const;

/** Les anciennes couleurs posées d'office (jamais choisies par quelqu'un) finissent toutes par ce bleu nuit. */
const OLD_AUTO = '#1F2850';

/** Les couleurs d'un groupe : celles que son créateur a choisies, sinon celles par défaut. */
export const coverOf = (from?: string | null, to?: string | null): readonly [string, string] => (from && to && to.toUpperCase() !== OLD_AUTO ? [from, to] : DEFAULT_COVER);
