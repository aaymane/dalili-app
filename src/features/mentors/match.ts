import type { Mentor } from '@/data/types';
import type { Concern, Profile } from '@/features/profile/types';

/** Ce que l'étudiant et le mentor ont vraiment en commun, d'après leurs deux profils. Rien d'inventé. */
export type Reason = { kind: 'city'; city: string } | { kind: 'country' } | { kind: 'topic'; topic: string } | { kind: 'free' };
/** `score` ne sert qu'à ranger : on n'affiche jamais un chiffre sur une personne, seulement des raisons. */
export type Match = { score: number; reasons: Reason[] };
type Student = Pick<Profile, 'destinationCity' | 'country' | 'concerns'>;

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
  // « Visale » est une caution de logement, pas un visa.
  visa: /\bvisa\b|campus france/,
  housing: /logement|visale|housing/,
  money: /banque|caf|apl|budget|bourse|money/,
  loneliness: /solitude|integration|loneliness/,
  health: /secu|mutuelle|vitale|sante|health/,
  admin: /cvec|titre de sejour|prefecture|admin|paperasse/,
  job: /job|stage|alternance|emploi/,
  language: /langue|francais|language/,
};

/** Ce que tu cherches : un sujet, et pour une étape précise le mot exact (« Banque » plutôt que « CAF » pour ouvrir un compte). */
export type Wanted = { need: Concern; word?: RegExp };

const STEP_WANTED: Record<string, Wanted> = {
  bourses: { need: 'money', word: /bourse/ },
  tcf: { need: 'language' },
  ecole: { need: 'visa', word: /campus france|orientation/ },
  documents: { need: 'visa', word: /campus france/ },
  'campus-france': { need: 'visa', word: /campus france/ },
  ressources: { need: 'money', word: /budget|banque/ },
  visa: { need: 'visa', word: /\bvisa\b/ },
  logement: { need: 'housing', word: /logement/ },
  garant: { need: 'housing', word: /visale|garant/ },
  assurance: { need: 'housing', word: /assurance/ },
  cvec: { need: 'admin', word: /cvec/ },
  banque: { need: 'money', word: /banque/ },
  caf: { need: 'money', word: /caf|apl/ },
  'validation-visa': { need: 'visa', word: /\bvisa\b/ },
  secu: { need: 'health', word: /secu/ },
  mutuelle: { need: 'health', word: /mutuelle/ },
  medecin: { need: 'health', word: /medecin|sante/ },
  vitale: { need: 'health', word: /vitale/ },
  travail: { need: 'job' },
  renouvellement: { need: 'admin', word: /titre|prefecture/ },
};
export const wantedForStep = (stepId?: string): Wanted | null => (stepId ? (STEP_WANTED[stepId] ?? null) : null);

/** Le sujet du mentor qui répond à ce besoin, tel qu'il l'a écrit. Une étape précise ne se contente pas d'un sujet voisin. */
export const topicFor = (specialties: string[], { need, word }: Wanted) => specialties.find((s) => (word ?? TOPIC[need]).test(plain(s))) ?? specialties.find((s) => s === need);

/** Ceux qui savent aider et qui prennent des demandes en ce moment. */
export const helpersFor = (mentors: Mentor[], wanted: Wanted) => mentors.filter((m) => m.availableThisWeek && topicFor(m.specialties, wanted));

/** « Visa étudiant » et « Le visa » disent la même chose : on garde les mots du mentor. */
export const uniqueSpecialties = (list: string[]) =>
  [...new Set(list)].filter((s) => !(s in TOPIC) || !list.some((o) => !(o in TOPIC) && TOPIC[s as Concern].test(plain(o))));

/** Les raisons, de la plus utile à la moins utile : ton besoin du moment, ta ville, ton pays, tes autres sujets, sa disponibilité. */
export function matchMentor(m: Pick<Mentor, 'city' | 'origin' | 'specialties' | 'availableThisWeek'>, p: Student, wanted: Wanted | null = null): Match {
  const reasons: Reason[] = [];
  const topics: string[] = [];
  let score = 0;
  const needed = wanted ? topicFor(m.specialties, wanted) : undefined;
  if (needed) {
    score += 6;
    topics.push(needed);
    reasons.push({ kind: 'topic', topic: needed });
  }
  if (p.destinationCity && plain(m.city) === plain(p.destinationCity)) {
    score += 3;
    reasons.push({ kind: 'city', city: m.city });
  }
  if (p.country && CITY_COUNTRY[plain(m.origin).replace(/[^a-z]/g, '')] === p.country) {
    score += 2;
    reasons.push({ kind: 'country' });
  }
  for (const k of p.concerns) {
    const topic = topicFor(m.specialties, { need: k });
    if (!topic || topics.includes(topic)) continue;
    score += 1;
    topics.push(topic);
    reasons.push({ kind: 'topic', topic });
  }
  if (m.availableThisWeek) {
    score += 1;
    reasons.push({ kind: 'free' });
  }
  return { score, reasons };
}

export type Ranked<T extends Mentor = Mentor> = { m: T; match: Match };

/** Les plus proches de toi d'abord ; à égalité, les mieux notés. L'ordre ne bouge pas d'un affichage à l'autre. */
export function rankMentors<T extends Mentor>(list: T[], p: Student, wanted: Wanted | null = null): Ranked<T>[] {
  return list
    .map((m) => ({ m, match: matchMentor(m, p, wanted) }))
    .sort((a, b) => b.match.score - a.match.score || b.m.rating - a.m.rating || a.m.id.localeCompare(b.m.id));
}

export type Pick3<T extends Mentor = Mentor> = Ranked<T> & { /** La raison à dire en premier. */ why: Reason | null };
const keyOf = (r: Reason) => (r.kind === 'topic' ? `topic:${r.topic}` : r.kind);

/**
 * Trois mentors, pas plus. Le premier est le plus proche de toi ; les suivants apportent si possible une autre raison
 * (l'un vit dans ta ville, l'autre vient de ton pays…). Un mentor en pause ne passe que s'il n'y a personne d'autre.
 */
export function pickThree<T extends Mentor>(list: T[], p: Student, wanted: Wanted | null = null, max = 3): Pick3<T>[] {
  const ranked = rankMentors(list, p, wanted);
  const pool = [...ranked.filter((x) => x.m.availableThisWeek), ...ranked.filter((x) => !x.m.availableThisWeek)];
  const free = pool.filter((x) => x.m.availableThisWeek).length;
  const out: Pick3<T>[] = [];
  const said = new Set<string>();
  while (out.length < max && pool.length) {
    // Les mentors en pause n'entrent en jeu qu'une fois les autres placés.
    const open = out.length < free ? pool.filter((x) => x.m.availableThisWeek) : pool;
    const fresh = (x: Ranked<T>) => x.match.reasons.find((r) => r.kind !== 'free' && !said.has(keyOf(r)));
    const next = open.find(fresh) ?? open[0];
    const why = fresh(next) ?? next.match.reasons.find((r) => r.kind !== 'free') ?? null;
    if (why) said.add(keyOf(why));
    out.push({ ...next, why });
    pool.splice(pool.indexOf(next), 1);
  }
  return out;
}
