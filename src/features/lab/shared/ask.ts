import { snapshot, type Term } from '@/data/content';

import type { LabT } from '../copy';
import type { LabStep, Need, Scenario } from '../scenario';
import { shortLabel } from '../scenario';

/**
 * Ce que Dalili IA reçoit comme contexte quand on l'ouvre depuis un élément de l'accueil, et les questions qu'elle
 * propose. Les seules réponses affichées dans le labo sont déterministes et sourcées (lexique et parcours du site) ;
 * une question ouverte n'est jamais « répondue » par un faux texte : le labo dit que l'envoi est coupé.
 */
export type AskTopic = { kind: 'step'; step: LabStep } | { kind: 'need'; need: Need } | { kind: 'blocker' } | { kind: 'deadline' };

export type AskAnswer = { kind: 'term'; term: Term } | { kind: 'step'; step: LabStep } | { kind: 'off' };
export type AskItem = { id: string; q: string; answer: AskAnswer };

const termsOf = (step: LabStep) =>
  (step.step.terms ?? []).map((t) => snapshot.glossary.find((g) => g.term === t)).filter((g): g is Term => !!g);

export function topicLabel(topic: AskTopic, s: Scenario) {
  switch (topic.kind) {
    case 'step':
      return topic.step.step.title;
    case 'need':
      return topic.need.label;
    case 'blocker':
      return s.blocker?.label ?? '';
    case 'deadline':
      return s.current?.step.title ?? '';
  }
}

export function askItems(topic: AskTopic, s: Scenario, t: LabT): AskItem[] {
  const current = s.current;
  const items: AskItem[] = [];
  const step = topic.kind === 'step' ? topic.step : current;
  if (topic.kind === 'need' || topic.kind === 'blocker') {
    const need = topic.kind === 'need' ? topic.need : s.blocker;
    if (need) items.push({ id: 'need', q: t('qNeed', { need: need.label }), answer: { kind: 'off' } });
    if (s.blockerStep && (topic.kind === 'blocker' || need?.status === 'blocked')) {
      items.push({ id: 'housing', q: t('qHousing'), answer: { kind: 'off' } });
      items.push({ id: 'explain-blocker', q: t('qStep', { step: shortLabel(s.blockerStep.step) }), answer: { kind: 'step', step: s.blockerStep } });
    }
  }
  if (step) {
    if (topic.kind === 'step' || topic.kind === 'deadline') {
      items.push({ id: 'explain', q: t('qStep', { step: shortLabel(step.step) }), answer: { kind: 'step', step } });
    }
    termsOf(step).forEach((term) => items.push({ id: `term-${term.term}`, q: t('qTerm', { term: term.term }), answer: { kind: 'term', term } }));
    if (step.step.id === 'visa' && topic.kind !== 'need') items.push({ id: 'book', q: t('qBook'), answer: { kind: 'off' } });
  }
  return items.slice(0, 4);
}
