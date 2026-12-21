import { labFonts } from '../shared/fonts';
import type { AskTheme } from '../shared/AskSheet';

/**
 * Direction A — Beyond Borders, « Le Terminal ».
 * La nuit d'un terminal à 5 h du matin : noir bleuté, papier chaud de la carte d'embarquement, ambre des tableaux
 * de départ pour l'information, et un seul bleu pour agir. Les couleurs du prototype vivent ici, pas dans les écrans.
 */
export const A = {
  night: '#05070F',
  night2: '#0A0F22',
  panel: '#0D1329',
  panelHi: '#131A36',
  line: 'rgba(255,255,255,0.09)',
  lineHi: 'rgba(255,255,255,0.16)',
  paper: '#F2EEE4',
  paperShade: '#E7E1D3',
  paperInk: '#0E1430',
  paperSub: '#5A6078',
  paperLine: '#CFC7B5',
  white: '#F5F7FF',
  sub: '#9AA3C4',
  faint: '#646D90',
  amber: '#FFB547',
  amberSoft: 'rgba(255,181,71,0.14)',
  mint: '#7DE3B9',
  mintSoft: 'rgba(125,227,185,0.14)',
  red: '#FF8C9A',
  redSoft: 'rgba(255,140,154,0.14)',
  /** Action : le bleu électrique, éclairci pour rester lisible sur la nuit. */
  action: '#2F6BFF',
  onAction: '#FFFFFF',
  glow: 'rgba(47,107,255,0.28)',
} as const;

export const askThemeA: AskTheme = {
  scrim: 'rgba(2,3,10,0.66)',
  sheet: A.panel,
  ink: A.white,
  sub: A.sub,
  line: A.lineHi,
  accent: A.amber,
  onAccent: A.night,
  chip: A.panelHi,
  bubble: A.action,
  bubbleInk: A.onAction,
  answer: A.night2,
  title: labFonts.signage,
  body: labFonts.body,
  bodySemi: labFonts.bodySemi,
  radius: 28,
};
