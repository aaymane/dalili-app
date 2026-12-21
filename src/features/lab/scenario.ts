/**
 * LABO V2 — la situation fictive commune aux trois prototypes.
 *
 * Tout le contenu administratif (titres, « pourquoi », pièces, chiffres, lexique) vient de l'instantané embarqué du
 * site (`assets/content/core.json`, le même que l'app hors ligne) : rien n'est écrit en dur ici. Seuls la personne,
 * ses villes et sa date d'arrivée sont inventés. Aucune lecture ni écriture réseau, aucun store de l'app touché.
 */
import { snapshot, type FigureDisplay, type Term } from '@/data/content';
import { buildSteps, type Step } from '@/features/journey/steps';
import { emptyProfile, type Profile } from '@/features/profile/types';
import { addDays } from '@/lib/date';

/** La personne fictive : Casablanca → Lyon, Master, Campus France accepté, pas encore de logement. */
export const persona = {
  firstName: 'Yasmine',
  fromCity: 'Casablanca',
  fromCode: 'CMN',
  toCity: 'Lyon',
  toCode: 'LYS',
  /** Arrivée dans 74 jours : le visa (60 jours avant) tombe dans 14 jours, dans la fenêtre « 2 à 3 mois avant ». */
  arrivalInDays: 74,
} as const;

const profile: Profile = {
  ...emptyProfile,
  firstName: persona.firstName,
  country: 'MA',
  originCity: persona.fromCity,
  situation: 'abroad',
  studyLevel: 'master',
  campusStatus: 'accepted',
  destinationCity: persona.toCity,
  housing: 'none',
  concerns: ['visa', 'loneliness'],
};

/** Étapes déjà cochées à la main en plus de celles que l'onboarding coche seul (Campus France accepté). */
const MANUALLY_DONE = ['ressources'];

export type LabStep = {
  step: Step;
  date: Date;
  /** Jours entre aujourd'hui et l'échéance conseillée (négatif : passée). */
  inDays: number;
  done: boolean;
};

export type NeedStatus = 'ready' | 'check' | 'blocked';
export type Need = { label: string; status: NeedStatus; /** Étape du parcours qui fournit ce papier. */ from?: string };

/** Quel papier vient de quelle étape (« Le logement est demandé pour le visa », journey.json). */
const NEED_SOURCE: Record<string, string> = {
  'Attestation Campus France': 'campus-france',
  'Justificatif de ressources': 'ressources',
  'Attestation de logement': 'logement',
};

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

export function buildScenario(doneIds: readonly string[], checkedNeeds: readonly string[], now = new Date()) {
  const today = startOfDay(now);
  const arrival = addDays(today, persona.arrivalInDays);
  const steps = buildSteps(snapshot.journey, snapshot.figures, profile)
    .filter((s) => (s.appliesTo ? s.appliesTo(profile) : true))
    .sort((a, b) => a.offsetDays - b.offsetDays);

  const all: LabStep[] = steps.map((step) => {
    const date = addDays(arrival, step.offsetDays);
    const done = doneIds.includes(step.id) || MANUALLY_DONE.includes(step.id) || (step.autoDone ? step.autoDone(profile) : false);
    return { step, date, inDays: Math.round((date.getTime() - today.getTime()) / 86_400_000), done };
  });

  const current = all.find((s) => !s.done) ?? null;
  const doneCount = all.filter((s) => s.done).length;
  const upcoming = all.filter((s) => !s.done && s !== current).slice(0, 5);

  // Les pièces de l'étape en cours, avec leur état déduit du parcours : prête si l'étape qui la fournit est faite,
  // bloquante sinon ; « à vérifier » quand c'est à la personne de regarder (validité du passeport).
  const needs: Need[] = (current?.step.needs ?? []).map((label) => {
    const from = NEED_SOURCE[label];
    if (from) {
      const src = all.find((s) => s.step.id === from);
      return { label, from, status: !src || src.done ? 'ready' : 'blocked' };
    }
    return { label, status: checkedNeeds.includes(label) ? 'ready' : 'check' };
  });
  const blocker = needs.find((n) => n.status === 'blocked');
  const blockerStep = blocker?.from ? all.find((s) => s.step.id === blocker.from) ?? null : null;

  const phases = (['before', 'arrival', 'first_months'] as const).map((phase) => {
    const items = all.filter((s) => s.step.phase === phase);
    return { phase, total: items.length, done: items.filter((s) => s.done).length };
  });

  return {
    today,
    arrival,
    daysToArrival: persona.arrivalInDays,
    all,
    current,
    upcoming,
    doneCount,
    total: all.length,
    progress: all.length ? doneCount / all.length : 0,
    needs,
    blocker,
    blockerStep,
    phases,
    figures: (current?.step.figures ?? []) as FigureDisplay[],
    /** Sigles de l'étape en cours, définis par le lexique du site. */
    terms: (current?.step.terms ?? []).map((t) => snapshot.glossary.find((g) => g.term === t)).filter((g): g is Term => !!g),
    mentor: helper,
  };
}

export type Scenario = ReturnType<typeof buildScenario>;

/**
 * La personne qui peut aider : la mentore de démonstration de l'app (`src/data/demo.ts`, profil fictif du mode démo),
 * choisie parce qu'elle a fait Rabat → Lyon et connaît le logement, le point qui bloque.
 */
const helper = {
  id: 'm-nour',
  firstName: 'Nour',
  from: 'Rabat',
  city: 'Lyon',
  specialties: ['Logement', 'Visale', 'Campus France'],
  responseHours: 12,
  quote: '« J’ai mis 3 mois à trouver un logement. Je veux que ça te prenne 3 jours. »',
  color: '#A855F7',
};

/** Court nom d'étape pour les tableaux (le premier tag du site : VISA, LOGEMENT…). */
export const shortLabel = (s: Step) => s.tags[0] ?? s.title;
