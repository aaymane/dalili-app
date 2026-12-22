import { useT } from '@/i18n';

import type { Reason } from '../match';
import { specialtyLabel } from '../specialties';

/** Un point commun, dit en quelques mots. */
export function useReasonLabel() {
  const t = useT();
  return (r: Reason) => (r.kind === 'city' ? t('choose.city', { city: r.city }) : r.kind === 'country' ? t('choose.country') : r.kind === 'topic' ? t('choose.topic', { topic: specialtyLabel(r.topic) }) : t('choose.free'));
}
