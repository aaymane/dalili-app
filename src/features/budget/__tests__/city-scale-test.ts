import { shareOf, towerHeight, TOWER_MAX } from '../city-scale';

describe('la ville du budget', () => {
  it('la plus grosse dépense est le plus grand immeuble, et l’ordre est gardé', () => {
    const h = [900, 450, 130, 30].map((v) => towerHeight(v, 900));
    expect(h[0]).toBe(TOWER_MAX);
    expect([...h].sort((a, b) => b - a)).toEqual(h);
  });
  it('sous 420 €, l’échelle ne grossit plus : 300 € ne passe pas pour une grosse dépense', () => {
    expect(towerHeight(300, 300)).toBeLessThan(TOWER_MAX);
  });
  it('une dépense minuscule reste visible, et rien ne casse à zéro', () => {
    expect(towerHeight(1, 1000)).toBeGreaterThan(0);
    expect(Number.isFinite(towerHeight(0, 0))).toBe(true);
    expect(Number.isFinite(shareOf(10, 0))).toBe(true);
  });
  it('la part est un pourcentage entier', () => {
    expect(shareOf(300, 720)).toBe(42);
  });
});
