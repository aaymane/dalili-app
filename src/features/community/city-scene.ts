/**
 * L'image de chaque ville : sa silhouette, dessinée par `scripts/villes.mjs` (aucune photo), à l'aube ou le soir.
 * Une ville qu'on n'a pas dessinée reçoit un village et sa rivière, jamais le monument d'une autre.
 */
type Scene = { aube: number; soir: number };

 
const SCENES: Record<string, Scene> = {
  bordeaux: { aube: require('../../../assets/villes/bordeaux-aube.webp'), soir: require('../../../assets/villes/bordeaux-soir.webp') },
  caen: { aube: require('../../../assets/villes/caen-aube.webp'), soir: require('../../../assets/villes/caen-soir.webp') },
  'clermont-ferrand': { aube: require('../../../assets/villes/clermont-ferrand-aube.webp'), soir: require('../../../assets/villes/clermont-ferrand-soir.webp') },
  dijon: { aube: require('../../../assets/villes/dijon-aube.webp'), soir: require('../../../assets/villes/dijon-soir.webp') },
  france: { aube: require('../../../assets/villes/france-aube.webp'), soir: require('../../../assets/villes/france-soir.webp') },
  grenoble: { aube: require('../../../assets/villes/grenoble-aube.webp'), soir: require('../../../assets/villes/grenoble-soir.webp') },
  lille: { aube: require('../../../assets/villes/lille-aube.webp'), soir: require('../../../assets/villes/lille-soir.webp') },
  lyon: { aube: require('../../../assets/villes/lyon-aube.webp'), soir: require('../../../assets/villes/lyon-soir.webp') },
  marseille: { aube: require('../../../assets/villes/marseille-aube.webp'), soir: require('../../../assets/villes/marseille-soir.webp') },
  montpellier: { aube: require('../../../assets/villes/montpellier-aube.webp'), soir: require('../../../assets/villes/montpellier-soir.webp') },
  nantes: { aube: require('../../../assets/villes/nantes-aube.webp'), soir: require('../../../assets/villes/nantes-soir.webp') },
  nice: { aube: require('../../../assets/villes/nice-aube.webp'), soir: require('../../../assets/villes/nice-soir.webp') },
  paris: { aube: require('../../../assets/villes/paris-aube.webp'), soir: require('../../../assets/villes/paris-soir.webp') },
  rennes: { aube: require('../../../assets/villes/rennes-aube.webp'), soir: require('../../../assets/villes/rennes-soir.webp') },
  strasbourg: { aube: require('../../../assets/villes/strasbourg-aube.webp'), soir: require('../../../assets/villes/strasbourg-soir.webp') },
  toulouse: { aube: require('../../../assets/villes/toulouse-aube.webp'), soir: require('../../../assets/villes/toulouse-soir.webp') },
};
 

/** Les couleurs du verre posé sur une ville. */
export const CITY_LOOK = ['#2C57BE', '#0C1D55'] as const;

const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/[^a-z]+/g, '-');

export const cityKey = (city: string) => (slug(city) in SCENES ? slug(city) : 'france');

/** `at` : l'heure d'un rendez-vous. À partir de 17 h, la ville s'allume ; sinon, c'est l'aube. */
export function cityScene(city: string, at?: string): number {
  const h = at ? new Date(at).getHours() : 8;
  return SCENES[cityKey(city)][h >= 17 || h < 6 ? 'soir' : 'aube'];
}

/** La ville allumée, la nuit (le budget, les premières nuits). */
export const cityNight = (city: string): number => SCENES[cityKey(city)].soir;
