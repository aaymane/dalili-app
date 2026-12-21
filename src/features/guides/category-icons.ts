import { GraduationCap, HeartPulse, HousePlus, Stamp, TramFront, Wallet, type LucideIcon } from 'lucide-react-native';

import type { Tone } from '@/theme/tokens';

import type { GuideCategory } from './categories';

/** L'icône et la teinte de chaque catégorie de guides. */
export const CATEGORY_ICON: Record<GuideCategory, { icon: LucideIcon; tone: Tone }> = {
  visa: { icon: Stamp, tone: 'blue' },
  logement: { icon: HousePlus, tone: 'orange' },
  argent: { icon: Wallet, tone: 'green' },
  sante: { icon: HeartPulse, tone: 'red' },
  etudes: { icon: GraduationCap, tone: 'violet' },
  vie: { icon: TramFront, tone: 'slate' },
};
