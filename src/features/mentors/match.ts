import type { Mentor } from '@/data/types';
import type { Concern, Profile } from '@/features/profile/types';

/** Ce que l'étudiant et le mentor ont vraiment en commun, d'après leurs deux profils. Rien d'inventé. */
export type Reason = { kind: 'city'; city: string } | { kind: 'country' } | { kind: 'topic'; topic: string } | { kind: 'free' };
export type Match = { /** 0 → 100, ou `null` : pas assez de réponses de l'étudiant pour comparer. */ percent: number | null; reasons: Reason[] };

/** En dessous, le chiffre n'apprend rien : on dit plutôt ce que le mentor peut faire. */
export const SHOWN_FROM = 30;

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
/** Les grandes villes de départ : le mentor écrit sa ville, l'étudiant donne son pays. */
const CITY_COUNTRY: Record<string, string> = Object.fromEntries(
  Object.entries({
    MA: 'casablanca rabat meknes fes marrakech tanger agadir oujda kenitra tetouan sale safi eljadida',
    DZ: 'alger oran constantine annaba bejaia tlemcen setif blida batna mostaganem',
    TN: 'tunis sfax sousse bizerte gabes monastir nabeul kairouan',
    SN: 'dakar thies',
    CI: 'abidjan yamoussoukro',
    CM: 'douala yaounde',
    LB: 'beyrouth tripoli',
  }).flatMap(([k, v]) => v.split(' ').map((city) => [city, k])),
);
/** Une spécialité est un thème du profil (`visa`), ou un texte libre plus ancien (« CAF & APL »). */
const TOPIC: Record<Concern, RegExp> = {
  visa: /visa|campus france/,
  housing: /logement|visale|housing/,
  money: /banque|caf|apl|budget|bourse|money/,
  loneliness: /solitude|integration|loneliness/,
  health: /secu|mutuelle|vitale|sante|health/,
  admin: /cvec|caf|titre|prefecture|admin/,
  job: /job|stage|alternance|emploi/,
  language: /langue|francais|language/,
};

export function matchMentor(m: Pick<Mentor, 'city' | 'origin' | 'specialties' | 'availableThisWeek'>, p: Pick<Profile, 'destinationCity' | 'country' | 'concerns'>): Match {
  const reasons: Reason[] = [];
  let got = 0;
  let max = 1;
  let answers = 0;
  if (p.destinationCity) {
    answers++;
    max += 2;
    if (plain(m.city) === plain(p.destinationCity)) {
      got += 2;
      reasons.push({ kind: 'city', city: m.city });
    }
  }
  const from = CITY_COUNTRY[plain(m.origin).replace(/[^a-z]/g, '')];
  if (p.country && from) {
    answers++;
    max += 2;
    if (from === p.country) {
      got += 2;
      reasons.push({ kind: 'country' });
    }
  }
  if (p.concerns.length) {
    answers++;
    max += 3;
    const topics = p.concerns.map((k) => m.specialties.find((s) => s === k || TOPIC[k].test(plain(s)))).filter((s): s is string => !!s);
    got += (3 * topics.length) / p.concerns.length;
    [...new Set(topics)].forEach((topic) => reasons.push({ kind: 'topic', topic }));
  }
  if (m.availableThisWeek) {
    got += 1;
    reasons.push({ kind: 'free' });
  }
  return { percent: answers >= 2 ? Math.round((100 * got) / max) : null, reasons };
}

/** Les plus proches de toi d'abord ; à égalité, les mieux notés. L'ordre ne bouge pas d'un affichage à l'autre. */
export function rankMentors<T extends Mentor>(list: T[], p: Pick<Profile, 'destinationCity' | 'country' | 'concerns'>) {
  return list
    .map((m) => ({ m, match: matchMentor(m, p) }))
    .sort((a, b) => (b.match.percent ?? 0) - (a.match.percent ?? 0) || Number(b.m.availableThisWeek) - Number(a.m.availableThisWeek) || b.m.rating - a.m.rating || a.m.id.localeCompare(b.m.id));
}
