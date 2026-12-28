import { useContent, useGuide } from '@/data/hooks';
import { useJourney } from '@/features/journey/store';
import { useProfile } from '@/features/profile/store';
import type { Concern } from '@/features/profile/types';
import { useCurrentLanguage, useT } from '@/i18n';

/** L'étape qui répond à chaque inquiétude (la solitude n'a pas de démarche : les mentors et les groupes y répondent). */
const STEP_OF: Partial<Record<Concern, string>> = { visa: 'visa', housing: 'logement', money: 'bourses', health: 'secu', admin: 'campus-france', job: 'travail', language: 'tcf' };

/**
 * Trois questions, trois sujets : ton étape, ce qui t'inquiète, ta ville. Les deux premières viennent de la FAQ des
 * guides du site, indexées telles quelles : le cerveau y répond à coup sûr.
 */
export function useSuggestions(): string[] {
  const t = useT();
  const j = useJourney();
  const concerns = useProfile((s) => s.profile.concerns);
  const city = useProfile((s) => s.profile.destinationCity);
  const { data: cities } = useContent('cities');
  // La FAQ est en français (le site) : dans une autre langue, on garde les questions traduites de l'app.
  const french = useCurrentLanguage() === 'fr';
  const mine = j.current?.step.guides[0];
  const worry = concerns.flatMap((k) => j.all.filter((i) => i.kind === 'official' && !i.done && i.step.id === STEP_OF[k]).flatMap((i) => (i.kind === 'official' ? i.step.guides.slice(0, 1) : []))).find((slug) => slug !== mine);
  const now = useGuide(mine).data?.faq;
  const next = useGuide(worry).data?.faq;
  const short = (faq?: { question: string }[]) => (french ? (faq ?? []).map((f) => f.question).filter((q) => q.length <= 90) : []);
  const place = city && cities.some((x) => x.name === city) ? [t('ai.cityCost', { city })] : [];
  const picked = [...short(now).slice(0, 1), ...short(next).slice(0, 1), ...place];
  return [...new Set([...picked, t('ai.general1'), t('ai.general2'), t('ai.general3')])].slice(0, 3);
}
