import type { Mentor } from '@/data/types';

import { matchMentor, pickThree, topicFor, uniqueSpecialties, wantedForStep } from '../match';
import { nextMoments } from '../moments';

const mentor = { city: 'Lyon', origin: 'Rabat', specialties: ['Logement', 'visa'], availableThisWeek: true };
const student = { destinationCity: 'Lyon', country: 'MA' as const, concerns: ['housing' as const, 'visa' as const] };
const make = (id: string, over: Partial<Mentor>) => ({ id, firstName: id, lastName: '', headline: '', rating: 5, ...mentor, ...over }) as Mentor;

test('toutes les raisons, dans un ordre utile', () => {
  expect(matchMentor(mentor, student).reasons.map((x) => x.kind)).toEqual(['city', 'country', 'topic', 'topic', 'free']);
});
test('rien en commun : aucune raison inventée', () => {
  expect(matchMentor({ ...mentor, availableThisWeek: false }, { destinationCity: 'Paris', country: 'TN', concerns: ['job'] })).toEqual({ score: 0, reasons: [] });
});
test('le besoin du moment passe devant, sans être répété', () => {
  const r = matchMentor(mentor, student, { need: 'visa' }).reasons;
  expect(r[0]).toEqual({ kind: 'topic', topic: 'visa' });
  expect(r.filter((x) => x.kind === 'topic')).toHaveLength(2);
});
test('Visale est une caution, pas un visa', () => {
  expect(topicFor(['Visale'], { need: 'visa' })).toBeUndefined();
  expect(topicFor(['Visale'], { need: 'housing' })).toBe('Visale');
});
test('le même sujet n’est pas affiché deux fois', () => {
  expect(uniqueSpecialties(['Visa étudiant', 'visa', 'health'])).toEqual(['Visa étudiant', 'health']);
});
test('chaque étape cherche le bon mot, et une étape sans sujet ne force rien', () => {
  const adnane = ['Visa étudiant', 'CAF & APL', 'Banque'];
  expect(topicFor(adnane, wantedForStep('banque')!)).toBe('Banque');
  expect(topicFor(adnane, wantedForStep('caf')!)).toBe('CAF & APL');
  // La CAF n'aide pas pour la CVEC.
  expect(topicFor(adnane, wantedForStep('cvec')!)).toBeUndefined();
  expect(topicFor(adnane, wantedForStep('bourses')!)).toBeUndefined();
  // Un mentor inscrit dans l'app coche un thème entier : il compte.
  expect(topicFor(['money'], wantedForStep('bourses')!)).toBe('money');
  expect(wantedForStep('sim')).toBeNull();
  expect(wantedForStep(undefined)).toBeNull();
});
test('trois mentors, chacun avec sa propre raison', () => {
  const list = [
    make('a', {}),
    make('b', { origin: 'Tunis' }),
    make('c', { city: 'Lille', specialties: [] }),
    make('d', { city: 'Nice', origin: 'Dakar', specialties: ['Logement'] }),
  ];
  const three = pickThree(list, student);
  expect(three).toHaveLength(3);
  expect(new Set(three.map((x) => JSON.stringify(x.why))).size).toBe(3);
});
test('un mentor en pause passe après ceux qui répondent', () => {
  const three = pickThree([make('pause', { availableThisWeek: false }), make('ok', { city: 'Nice', origin: 'Dakar', specialties: [] })], student);
  expect(three.map((x) => x.m.id)).toEqual(['ok', 'pause']);
  expect(three[0].why).toBeNull();
});
test('prochains moments : un par jour, sans les heures prises ni passées', () => {
  // Lundi 28 décembre 2026, midi à Paris.
  const now = new Date('2026-12-28T11:00:00Z');
  const slots = [{ weekday: 1, startTime: '11:00' }, { weekday: 1, startTime: '18:00' }, { weekday: 1, startTime: '19:00' }, { weekday: 3, startTime: '12:30' }];
  expect(nextMoments(slots, ['2026-12-28T17:00:00.000Z'], now, 2).map((d) => d.toISOString())).toEqual(['2026-12-28T18:00:00.000Z', '2026-12-30T11:30:00.000Z']);
});
