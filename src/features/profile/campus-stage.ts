import { useJourneyStore } from '@/features/journey/store';

import { WAITING_DONE } from './questions';
import { useProfile } from './store';

/** Où en est le dossier, avec les mots de l'étudiant. */
export type CampusStage = 'not_started' | 'in_progress' | 'waiting' | 'accepted';
export const CAMPUS_STAGES: CampusStage[] = ['not_started', 'in_progress', 'waiting', 'accepted'];

/** « J'attends » n'existe pas en base : c'est un dossier en cours dont tout le début est fait. */
export const statusOf = (stage: CampusStage) => (stage === 'waiting' ? 'in_progress' : stage);

/** Le stade enregistré (`null` : jamais répondu). « Inscrit », gardé des anciens profils, compte comme accepté. */
export function useCampusStage(): CampusStage | null {
  const status = useProfile((s) => s.profile.campusStatus);
  const sent = useJourneyStore((s) => WAITING_DONE.every((id) => s.overrides[id]));
  if (status === 'in_progress' && sent) return 'waiting';
  return status === 'enrolled' ? 'accepted' : status;
}

/** Aligne les démarches sur le stade choisi : « J'attends » coche le début, une correction le décoche. */
export function alignSteps(from: CampusStage | null, to: CampusStage | null) {
  if (from === to) return;
  const { overrides, toggle } = useJourneyStore.getState();
  // Dans la fiche Campus France, le compte et le dossier sont faits ; l'entretien, lui, peut encore venir.
  const tick = (list: number[]) => useJourneyStore.setState((s) => ({ ticks: { ...s.ticks, 'campus-france': list } }));
  if (to === 'waiting') {
    WAITING_DONE.filter((id) => !overrides[id]).forEach((id) => toggle(id, true));
    tick([0, 1]);
  } else if (from === 'waiting' && to !== 'accepted') {
    WAITING_DONE.forEach((id) => toggle(id, false));
    tick([]);
  }
}
