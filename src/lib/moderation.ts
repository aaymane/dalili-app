import { toast } from '@/components/feedback/Toast';
import { t } from '@/i18n';

import { haptics } from './haptics';

/**
 * Le premier filtre des contenus publiés (Apple, règle 1.2) : insultes graves, haine, sexe explicite, en français, anglais,
 * arabe et darija. Il compare des mots entiers. Le signalement et l'équipe s'occupent du reste.
 */
const WORDS = [
  'connard', 'connards', 'connasse', 'salope', 'salopes', 'encule', 'encules', 'enculer', 'pute', 'putes', 'fdp', 'ntm', 'pede', 'pedes', 'tapette', 'negre', 'negres', 'negro', 'bougnoule', 'bougnoules', 'bicot', 'youpin', 'youpins', 'batard', 'batards',
  'fuck', 'fucking', 'motherfucker', 'bitch', 'bitches', 'cunt', 'whore', 'slut', 'nigger', 'niggers', 'nigga', 'faggot', 'faggots', 'porn', 'porno',
  'zebi', 'zebbi', 'kahba', 'qahba', '9ahba', 'sharmouta', 'charmouta',
  'قحبة', 'القحبة', 'شرموطة', 'زبي', 'منيك',
];
const PHRASES = ['nique ta mere', 'nique ta race', 'fils de pute', 'va te faire foutre', 'sale arabe', 'sale noir', 'sale juif', 'kill yourself', 'suicide toi'];
const SET = new Set(WORDS);

const plain = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

export function isHurtful(text: string): boolean {
  const clean = plain(text);
  return clean.split(' ').some((w) => SET.has(w)) || PHRASES.some((p) => ` ${clean} `.includes(` ${p} `));
}

/** Vrai si on refuse de publier : l'auteur est prévenu et peut réécrire, rien n'est perdu. */
export function refuseHurtful(...texts: string[]): boolean {
  if (!texts.some(isHurtful)) return false;
  haptics.warning();
  toast(t('moderation.refused'), 'info');
  return true;
}
