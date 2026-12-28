import { useT } from '@/i18n';

import type { Reason } from '../match';
import { specialtyLabel } from '../specialties';

/** Un point commun, dit en quelques mots. */
export function useReasonLabel() {
  const t = useT();
  return (r: Reason) => (r.kind === 'city' ? t('choose.city', { city: r.city }) : r.kind === 'country' ? t('choose.country') : r.kind === 'topic' ? t('choose.topic', { topic: specialtyLabel(r.topic) }) : t('choose.free'));
}

/** Pourquoi ce mentor : sa première vraie raison, ou à défaut ce qu'il connaît. Vide s'il n'a rien indiqué. */
export function useWhy() {
  const t = useT();
  const label = useReasonLabel();
  return (why: Reason | null | undefined, specialties: string[]) => (why ? label(why) : specialties[0] ? t('choose.topic', { topic: specialtyLabel(specialties[0]) }) : '');
}
