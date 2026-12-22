import { matchMentor } from '../match';

const mentor = { city: 'Lyon', origin: 'Rabat', specialties: ['Logement', 'visa'], availableThisWeek: true };
const student = { destinationCity: 'Lyon', country: 'MA' as const, concerns: ['housing' as const, 'visa' as const] };

test('tout en commun : 100, avec les raisons', () => {
  const r = matchMentor(mentor, student);
  expect(r.percent).toBe(100);
  expect(r.reasons.map((x) => x.kind)).toEqual(['city', 'country', 'topic', 'topic', 'free']);
});
test('rien en commun : 0, sans raison', () => {
  expect(matchMentor({ ...mentor, availableThisWeek: false }, { destinationCity: 'Paris', country: 'TN', concerns: ['job'] })).toEqual({ percent: 0, reasons: [] });
});
test('profil presque vide : pas de pourcentage inventé', () => {
  expect(matchMentor(mentor, { destinationCity: 'Lyon', country: null, concerns: [] }).percent).toBeNull();
});
test('ville de départ inconnue : elle ne compte ni pour ni contre', () => {
  const r = matchMentor({ ...mentor, origin: 'Ailleurs' }, student);
  expect(r.percent).toBe(100);
  expect(r.reasons.some((x) => x.kind === 'country')).toBe(false);
});
