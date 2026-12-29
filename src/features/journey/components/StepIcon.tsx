import { BadgeCheck, Bus, CreditCard, FileText, GraduationCap, Handshake, HeartPulse, House, Landmark, Languages, Plane, Receipt, ShieldCheck, Smartphone, Stethoscope, Wallet, type Icon } from '@/components/icons';

import { IconGlass } from '@/components/ui/IconGlass';

import type { StepIcon as StepIconName } from '../steps';

const MAP: Record<StepIconName, Icon> = {
  languages: Languages,
  graduation: GraduationCap,
  file: FileText,
  passport: BadgeCheck,
  home: House,
  handshake: Handshake,
  receipt: Receipt,
  plane: Plane,
  shield: ShieldCheck,
  badge: BadgeCheck,
  bank: Landmark,
  phone: Smartphone,
  health: Stethoscope,
  wallet: Wallet,
  card: CreditCard,
  bus: Bus,
  heart: HeartPulse,
};

export function StepIcon({ name, size = 20, color }: { name: StepIconName; size?: number; color: string }) {
  const I = MAP[name];
  return <I size={size} color={color} />;
}

/** L'icône d'une étape dans son rond. `lit` : sur la carte bleue. */
export function StepIconTile({ name, size = 42, lit }: { name: StepIconName; size?: number; lit?: boolean }) {
  return <IconGlass icon={MAP[name] ?? FileText} lit={lit} size={size} />;
}
