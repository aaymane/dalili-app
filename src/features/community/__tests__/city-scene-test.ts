import core from '../../../../assets/content/core.json';
import { cityKey, cityScene } from '../city-scene';

test('chaque ville du site a son image', () => {
  expect(core.cities.filter((c) => cityKey(c.name) === 'france').map((c) => c.name)).toEqual([]);
});
test('accents, majuscules et villes inconnues', () => {
  expect(cityKey(' LYON ')).toBe('lyon');
  expect(cityKey('Clermont-Ferrand')).toBe('clermont-ferrand');
  expect(cityKey('Le Havre')).toBe('france');
  expect(cityKey('')).toBe('france');
});
test('la ville a toujours une image, de jour comme de nuit', () => {
  expect(cityScene('Lyon')).toBeTruthy();
  expect(cityScene('Lyon', '2027-01-05T20:00:00')).toBeTruthy();
});
