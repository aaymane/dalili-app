import { Platform } from 'react-native';

import type { AskTheme } from '../shared/AskSheet';
import { labFonts } from '../shared/fonts';

/**
 * Direction B — Liquid Intelligence, « La lentille ».
 * Un champ de lumière clair (bleu, violet, menthe) qui dérive lentement derrière des surfaces de verre ; l'encre
 * Dalili pour lire, le bleu électrique pour agir, et le dégradé indigo → violet réservé à l'IA (la goutte).
 */
export const B = {
  bg: '#F3F5FC',
  ink: '#0B1233',
  sub: '#4A5378',
  faint: '#8A91AD',
  glassTint: Platform.OS === 'ios' ? 'rgba(255,255,255,0.42)' : 'rgba(255,255,255,0.82)',
  glassEdge: 'rgba(255,255,255,0.85)',
  glassLine: 'rgba(11,18,51,0.07)',
  action: '#014DF8',
  onAction: '#FFFFFF',
  ai: ['#4D6BFF', '#7A5AF8'] as const,
  aiInk: '#5B4EF0',
  done: '#0E9F6E',
  doneSoft: 'rgba(14,159,110,0.12)',
  check: '#B7791F',
  checkSoft: 'rgba(232,162,26,0.16)',
  blocked: '#D5303E',
  blockedSoft: 'rgba(229,72,77,0.12)',
} as const;

export const sys = labFonts.system;

export const askThemeB: AskTheme = {
  scrim: 'rgba(11,18,51,0.28)',
  sheet: '#F8F9FE',
  ink: B.ink,
  sub: B.sub,
  line: 'rgba(11,18,51,0.10)',
  accent: B.aiInk,
  onAccent: '#FFFFFF',
  chip: '#FFFFFF',
  bubble: B.action,
  bubbleInk: '#FFFFFF',
  answer: '#FFFFFF',
  title: labFonts.bodySemi,
  body: labFonts.body,
  bodySemi: labFonts.bodySemi,
  radius: 34,
};
