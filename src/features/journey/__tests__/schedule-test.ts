import { planDates } from '../schedule';
import { toISODate } from '@/lib/date';
import { elide } from '@/lib/french';

const steps = [
  { id: 'bourses', offsetDays: -350 },
  { id: 'tcf', offsetDays: -340 },
  { id: 'visa', offsetDays: -60 },
  { id: 'arrivee', offsetDays: 0 },
];
const iso = (m: Map<string, Date>) => Object.fromEntries([...m].map(([k, d]) => [k, toISODate(d)]));

describe('dates du plan', () => {
  it('commencé à temps : le compte à rebours normal', () => {
    expect(iso(planDates(steps, new Date(2027, 8, 1), new Date(2026, 7, 1)))).toEqual({ bourses: '2026-09-16', tcf: '2026-09-26', visa: '2027-07-03', arrivee: '2027-09-01' });
  });

  it('commencé en décembre : rien n’est daté d’avant l’inscription, et l’ordre reste', () => {
    expect(iso(planDates(steps, new Date(2027, 8, 1), new Date(2026, 11, 28)))).toEqual({ bourses: '2026-12-30', tcf: '2027-01-03', visa: '2027-07-03', arrivee: '2027-09-01' });
  });

  it('arrivée toute proche : le rattrapage se serre avant l’étape suivante', () => {
    const start = new Date(2026, 11, 28);
    const d = planDates(steps, new Date(2027, 0, 1), start);
    const missed = ['bourses', 'tcf', 'visa'].map((id) => d.get(id)!.getTime());
    expect(missed).toEqual([...missed].sort((a, b) => a - b));
    expect(missed[0]).toBeGreaterThanOrEqual(start.getTime());
    expect(missed[2]).toBeLessThanOrEqual(new Date(2027, 0, 1).getTime());
  });
});

it('élision devant une ville', () => {
  expect(elide('Départ de Alger')).toBe('Départ d’Alger');
  expect(elide('tu pars de Casablanca')).toBe('tu pars de Casablanca');
});

it('une étape déjà faite avant le départ ne prend la place de personne', () => {
  const d = planDates(steps, new Date(2027, 8, 1), new Date(2026, 11, 28), new Set(['bourses']));
  expect(toISODate(d.get('tcf')!)).toBe('2026-12-30');
});
