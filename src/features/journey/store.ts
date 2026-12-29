import { useMemo } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { toast } from '@/components/feedback/Toast';
import { effectiveArrival, useProfile } from '@/features/profile/store';
import { t } from '@/i18n';
import { addDays, toISODate } from '@/lib/date';
import { persistStorage } from '@/lib/storage';
import { track } from '@/lib/analytics';

import { syncCustomStep, syncStep } from './api';
import { planDates } from './schedule';
import { useSteps, type Phase, type Step } from './steps';

export type CustomStep = { id: string; title: string; date: string; done: boolean };

/** Cochée : on retient l'instant (le tampon du passeport) ; décochée : le tampon s'efface. */
function stampDate(doneAt: Record<string, string>, id: string, done: boolean) {
  if (!done) {
    const { [id]: _gone, ...rest } = doneAt;
    return rest;
  }
  return { ...doneAt, [id]: new Date().toISOString() };
}

/** L'étape reste cochée sur le téléphone ; on prévient seulement que la base ne l'a pas reçue. */
const notSaved = () => toast(t('journey.notSaved'), 'info');

type JourneyState = {
  /** Le jour où l'étudiant a commencé son parcours (ISO) : aucune étape n'est datée d'avant (`schedule.ts`). */
  startedAt: string | null;
  /** Retient ce jour, une seule fois. */
  begin: () => void;
  /** Refait le planning : les étapes glissées repartent d'aujourd'hui, dans l'ordre. */
  replan: (late: number) => void;
  /** Statut forcé par l'utilisateur (prioritaire sur `autoDone`). */
  overrides: Record<string, boolean>;
  /** Quand chaque étape (officielle ou perso) a été cochée, en ISO : la date de son tampon dans le passeport. */
  doneAt: Record<string, string>;
  /** Les gestes cochés dans la fiche d'une étape (leur rang), sur ce téléphone : pour reprendre où on en était. */
  ticks: Record<string, number[]>;
  toggleTick: (id: string, i: number) => void;
  custom: CustomStep[];
  /** Phases déjà célébrées (badge débloqué). */
  celebrated: Phase[];
  /** Le visa vient d'être coché : l'écran de déblocage du billet doit s'ouvrir (gardé si l'app se ferme avant). */
  ticketPending: boolean;
  /** Le déblocage a déjà été vu : il ne revient pas si on décoche puis recoche le visa. */
  ticketSeen: boolean;
  /** Le compte à rebours la dernière fois que l'accueil l'a montré : le lendemain, le volet part de là. */
  countdownSeen: number | null;
  markCountdownSeen: (days: number) => void;
  /** La date d'arrivée (AAAA-MM-JJ) dont le tableau des arrivées a été vu : il revient si la date change. */
  arrivalSeen: string | null;
  markArrivalSeen: (date: string) => void;
  toggle: (id: string, done: boolean) => void;
  addCustom: (title: string, date: string) => CustomStep;
  toggleCustom: (id: string) => void;
  removeCustom: (id: string) => void;
  markCelebrated: (phase: Phase) => void;
  markTicketSeen: () => void;
  reset: () => void;
};

export const useJourneyStore = create<JourneyState>()(
  persist(
    (set) => ({
      startedAt: null,
      begin: () => set((s) => (s.startedAt ? s : { startedAt: new Date().toISOString() })),
      replan: (late) => {
        set({ startedAt: new Date().toISOString() });
        track('journey_replanned', { late });
      },
      overrides: {},
      doneAt: {},
      ticks: {},
      toggleTick: (id, i) =>
        set((s) => {
          const now = s.ticks[id] ?? [];
          return { ticks: { ...s.ticks, [id]: now.includes(i) ? now.filter((x) => x !== i) : [...now, i] } };
        }),
      custom: [],
      celebrated: [],
      ticketPending: false,
      ticketSeen: false,
      countdownSeen: null,
      markCountdownSeen: (days) => set((s) => (s.countdownSeen === days ? s : { countdownSeen: days })),
      arrivalSeen: null,
      markArrivalSeen: (date) => set({ arrivalSeen: date }),
      toggle: (id, done) => {
        // Seul le geste de l'étudiant ouvre le billet : une reprise depuis le serveur ne passe pas par ici.
        set((s) => ({
          overrides: { ...s.overrides, [id]: done },
          doneAt: stampDate(s.doneAt, id, done),
          ticketPending: s.ticketPending || (id === 'visa' && done && !s.ticketSeen),
        }));
        syncStep(id, done).catch(notSaved);
        track('step_toggled', { step: id, done });
      },
      addCustom: (title, date) => {
        const item = { id: `custom-${Date.now()}`, title: title.trim(), date, done: false };
        set((s) => ({ custom: [...s.custom, item] }));
        syncCustomStep(item).catch(notSaved);
        return item;
      },
      toggleCustom: (id) =>
        set((s) => {
          const custom = s.custom.map((c) => (c.id === id ? { ...c, done: !c.done } : c));
          const item = custom.find((c) => c.id === id);
          if (item) syncCustomStep(item).catch(notSaved);
          return { custom, doneAt: item ? stampDate(s.doneAt, id, item.done) : s.doneAt };
        }),
      removeCustom: (id) =>
        set((s) => {
          const item = s.custom.find((c) => c.id === id);
          if (item) syncCustomStep(item, true).catch(notSaved);
          return { custom: s.custom.filter((c) => c.id !== id) };
        }),
      markCelebrated: (phase) => set((s) => ({ celebrated: [...new Set([...s.celebrated, phase])] })),
      markTicketSeen: () => set({ ticketPending: false, ticketSeen: true }),
      reset: () => set({ startedAt: null, overrides: {}, doneAt: {}, ticks: {}, custom: [], celebrated: [], ticketPending: false, ticketSeen: false, countdownSeen: null, arrivalSeen: null }),
    }),
    { name: 'dalili.journey', storage: persistStorage, version: 1 },
  ),
);

export type JourneyItem =
  | { kind: 'official'; step: Step; date: Date; done: boolean; current: boolean }
  | { kind: 'custom'; custom: CustomStep; date: Date; done: boolean; current: false };

/**
 * Parcours personnalisé : étapes applicables au profil, datées, avec statut et étape courante.
 */
export function useJourney() {
  const profile = useProfile((s) => s.profile);
  const overrides = useJourneyStore((s) => s.overrides);
  const custom = useJourneyStore((s) => s.custom);
  const startedAt = useJourneyStore((s) => s.startedAt);
  const doneAt = useJourneyStore((s) => s.doneAt);
  const steps = useSteps();

  return useMemo(() => {
    const arrival = effectiveArrival(profile);
    const applicable = steps.filter((s) => (s.appliesTo ? s.appliesTo(profile) : true));
    const isDone = (step: Step) => overrides[step.id] ?? (step.autoDone ? step.autoDone(profile) : false);
    const start = startedAt ? new Date(startedAt) : new Date();
    // Déjà faites avant le départ du plan (ou sans date connue) : elles ne retardent pas les autres.
    const settled = new Set(applicable.filter((s) => isDone(s) && !(doneAt[s.id] && new Date(doneAt[s.id]) > start)).map((s) => s.id));
    const dates = planDates(applicable, arrival, start, settled);
    const official = applicable.map((step) => {
      const done = isDone(step);
      return { kind: 'official' as const, step, date: dates.get(step.id) ?? addDays(arrival, step.offsetDays), done, current: false };
    });
    // L'étape du jour = la plus proche échéance non faite, pas la première de la liste du site.
    const firstTodo = [...official].sort((a, b) => a.step.offsetDays - b.step.offsetDays).find((o) => !o.done);
    if (firstTodo) firstTodo.current = true;

    const byPhase: Record<Phase, JourneyItem[]> = { before: [], arrival: [], first_months: [] };
    official.forEach((o) => byPhase[o.step.phase].push(o));

    const customItems: JourneyItem[] = custom.map((c) => ({
      kind: 'custom',
      custom: c,
      date: new Date(c.date),
      done: c.done,
      current: false,
    }));
    // Les tâches perso s'insèrent dans la phase correspondant à leur date.
    customItems.forEach((c) => {
      const phase: Phase = c.date < arrival ? 'before' : c.date.getTime() - arrival.getTime() < 15 * 86_400_000 ? 'arrival' : 'first_months';
      byPhase[phase].push(c);
    });
    (Object.keys(byPhase) as Phase[]).forEach((p) =>
      byPhase[p].sort((a, b) => {
        // Les étapes faites restent en haut, comme sur le prototype, puis tri chronologique.
        if (a.kind === 'official' && b.kind === 'official') return a.step.offsetDays - b.step.offsetDays;
        return a.date.getTime() - b.date.getTime();
      }),
    );

    const doneCount = official.filter((o) => o.done).length;
    const progress = official.length ? doneCount / official.length : 0;
    const all: JourneyItem[] = [...official, ...customItems].sort((a, b) => a.date.getTime() - b.date.getTime());
    const upcoming = all.filter((i) => !i.done);

    return {
      arrival,
      arrivalISO: toISODate(arrival),
      byPhase,
      all,
      upcoming,
      current: firstTodo ?? null,
      doneCount,
      total: official.length,
      progress,
      phaseProgress: (p: Phase) => {
        const items = official.filter((o) => o.step.phase === p);
        return { done: items.filter((i) => i.done).length, total: items.length };
      },
    };
  }, [profile, overrides, custom, startedAt, doneAt, steps]);
}
