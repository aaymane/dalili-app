import type { JourneyItem } from '@/features/journey/store';

import { along, voyageOf } from '../student/voyage';

const step = (id: string, phase: string, done = false) => ({ kind: 'official', step: { id, phase }, date: new Date(), done, current: false }) as unknown as JourneyItem;
const mine = (id: string, done = false) => ({ kind: 'custom', custom: { id }, date: new Date(), done, current: false }) as unknown as JourneyItem;
const ids = (items: JourneyItem[]) => items.map((i) => (i.kind === 'official' ? i.step.id : i.custom.id));

describe('le voyage de l’accueil', () => {
  const all = [step('a', 'before', true), step('b', 'before'), step('c', 'before', true), mine('m'), step('d', 'arrival'), step('e', 'first_months')];

  it('range : fait, démarche du moment, puis la suite', () => {
    const v = voyageOf(all, 'b', {}, false);
    expect(ids(v.items)).toEqual(['a', 'c', 'b', 'm', 'd', 'e']);
    expect(v.here).toBe(2);
  });
  it('la dernière cochée est toujours juste derrière toi', () => {
    const v = voyageOf(all, 'b', { a: '2026-12-20T10:00:00Z', c: '2026-12-10T10:00:00Z' }, false);
    expect(ids(v.items).slice(0, 2)).toEqual(['c', 'a']);
  });
  it('l’avion suit les étapes d’avant le départ, pas les tâches perso', () => {
    const v = voyageOf(all, 'b', {}, false);
    expect(v.flight).toEqual([0, 1 / 3, 2 / 3, 1, 1, 1, 1]);
    expect(v.light[v.here]).toBeCloseTo(2 / 5);
    expect(v.light[6]).toBe(1);
  });
  it('arrivé : l’avion est posé, même s’il reste des étapes', () => {
    expect(new Set(voyageOf(all, 'b', {}, true).flight)).toEqual(new Set([1]));
  });
  it('tout coché : tu es après la dernière page ; parcours vide : rien ne casse', () => {
    const v = voyageOf([step('a', 'before', true)], null, {}, false);
    expect(v.here).toBe(1);
    expect(v.flight[1]).toBe(1);
    expect(voyageOf([], null, {}, false)).toEqual({ items: [], here: 0, flight: [1], light: [0] });
  });
  it('entre deux pages, les valeurs glissent et restent dans les bornes', () => {
    expect(along([0, 0.5, 1], 0.5)).toBe(0.25);
    expect(along([0, 0.5, 1], 9)).toBe(1);
    expect(along([0, 0.5, 1], -2)).toBe(0);
    expect(along([], 1)).toBe(0);
  });
});
