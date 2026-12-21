import type { AskTheme } from '../shared/AskSheet';
import { labFonts } from '../shared/fonts';

/**
 * Direction C — A New Chapter, « Le carnet ».
 * Un carnet de voyage posé sur une table : papier crème, encre bleu nuit (le navy de Dalili devient l'encre),
 * stylo bleu pour agir (le bleu électrique, adouci en bleu de stylo-bille), vert du tampon « fait », rouge du
 * stylo de correction pour ce qui bloque. Les rubans de masquage tiennent les photos.
 */
export const C = {
  desk: '#E6DDCB',
  deskDeep: '#D8CDB7',
  paper: '#FBF7EE',
  paperEdge: '#EFE7D6',
  rule: 'rgba(31,40,80,0.07)',
  ink: '#1F2850',
  inkSoft: '#4B5275',
  pencil: '#8D8676',
  pen: '#1F4FE0',
  onPen: '#FFFFFF',
  stamp: '#1C7A57',
  red: '#C4402D',
  tapeYellow: 'rgba(246,212,120,0.82)',
  tapeBlue: 'rgba(170,200,240,0.85)',
  tapePink: 'rgba(242,180,180,0.82)',
  postit: '#FFE9A3',
} as const;

export const askThemeC: AskTheme = {
  scrim: 'rgba(31,40,80,0.30)',
  sheet: C.paper,
  ink: C.ink,
  sub: C.inkSoft,
  line: 'rgba(31,40,80,0.14)',
  accent: C.pen,
  onAccent: C.onPen,
  chip: '#FFFFFF',
  bubble: C.pen,
  bubbleInk: C.onPen,
  answer: '#FFFFFF',
  title: labFonts.serifBold,
  body: labFonts.body,
  bodySemi: labFonts.bodySemi,
  radius: 26,
};
