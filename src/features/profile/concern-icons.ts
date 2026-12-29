import { BriefcaseBusiness, FolderOpen, HeartHandshake, HousePlus, Languages, Stamp, Stethoscope, Wallet, type Icon } from '@/components/icons';

import type { GlyphName } from '@/components/material/glass-icon-shapes';

import type { Concern } from './types';

/** Une icône par inquiétude (questionnaire, profil). */
export const CONCERN_ICON: Record<Concern, Icon> = {
  visa: Stamp,
  housing: HousePlus,
  money: Wallet,
  loneliness: HeartHandshake,
  health: Stethoscope,
  admin: FolderOpen,
  job: BriefcaseBusiness,
  language: Languages,
};

/** Les mêmes, en verre (questionnaire). */
export const CONCERN_GLYPH: Record<Concern, GlyphName> = { visa: 'passport', housing: 'home', money: 'coin', loneliness: 'people', health: 'heart', admin: 'paper', job: 'bag', language: 'bubble' };
