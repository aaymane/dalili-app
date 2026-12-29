import type { Country, Profile } from './types';

/** Les questions du départ, une par écran. `reminders` n'en est pas une : c'est la proposition de rappels, à la fin. */
export type Question = 'country' | 'hometown' | 'level' | 'campus' | 'city' | 'date' | 'housing' | 'concerns' | 'reminders';

type Asked = Pick<Profile, 'situation' | 'campusStatus'>;

/** L'étudiant a-t-il une place, à l'université ou dans une école ? Avant, il ne connaît ni sa ville ni sa date. */
export const hasPlace = (p: Asked) => p.situation === 'in_france' || p.campusStatus === 'accepted' || p.campusStatus === 'enrolled';

/**
 * Seulement ce qui change le parcours, et seulement ce que l'étudiant peut savoir. Déjà en France : plus de question
 * sur Campus France, et la ville n'est pas redemandée si elle vient d'être donnée (`cityKnown`). Dossier en cours ou
 * réponses attendues : ni ville, ni date, ni logement ; ils se donnent plus tard, depuis l'accueil (`ANSWER_QUESTIONS`).
 */
export function questionsFor(profile: Asked, cityKnown = false): Question[] {
  const here = profile.situation === 'in_france';
  const place = hasPlace(profile) || !profile.campusStatus;
  const list: (Question | false)[] = ['country', 'hometown', 'level', !here && 'campus', place && !cityKnown && 'city', place && 'date', place && 'housing', 'concerns', 'reminders'];
  return list.filter((q): q is Question => !!q);
}

/** « Tu as ta réponse ? » : les questions laissées de côté au départ. */
export const ANSWER_QUESTIONS: Question[] = ['campus', 'city', 'date', 'housing'];

/** Ce qui est forcément fait quand les choix sont envoyés et qu'on attend les réponses. */
export const WAITING_DONE = ['tcf', 'ecole', 'documents'];

/** Les pays au cœur de DALILI, montrés en premier ; les autres se déplient. */
export const MAIN_COUNTRIES: Country[] = ['MA', 'DZ', 'TN'];

/** Les grandes villes étudiantes, pour répondre sans clavier. */
export const HOME_CITIES: Partial<Record<Country, string[]>> = {
  MA: ['Casablanca', 'Rabat', 'Fès', 'Marrakech', 'Tanger', 'Agadir'],
  DZ: ['Alger', 'Oran', 'Constantine', 'Annaba', 'Béjaïa', 'Tlemcen'],
  TN: ['Tunis', 'Sfax', 'Sousse', 'Monastir', 'Bizerte', 'Gabès'],
  SN: ['Dakar', 'Thiès', 'Saint-Louis', 'Ziguinchor'],
  CI: ['Abidjan', 'Bouaké', 'Yamoussoukro', 'Daloa'],
  CM: ['Yaoundé', 'Douala', 'Dschang', 'Buea'],
  LB: ['Beyrouth', 'Tripoli', 'Saïda', 'Zahlé'],
};
