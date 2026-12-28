import type { Step } from '@/features/journey/steps';
import type { JourneyItem } from '@/features/journey/store';

import { isStarted, minutesLeft, readsFor } from '../reading';

const step = (id: string, guides: string[], done = false, current = false) => ({ kind: 'official', step: { id, guides } as Step, date: new Date(), done, current }) as JourneyItem;

it('range les guides : l’étape du jour, la suite non lue, puis ce qui est derrière', () => {
  const r = readsFor([step('visa', ['visa', 'caf'], true), step('cvec', ['cvec'], false, true), step('caf', ['caf', 'cvec']), step('sim', ['sim'])], ['sim']);
  expect(r.now).toEqual(['cvec']);
  expect(r.next).toEqual(['caf']);
  expect([...r.past]).toEqual(['visa']);
});

it('un guide est commencé entre le début et la fin, et le temps restant suit', () => {
  expect([undefined, 0.02, 0.4, 0.97].map(isStarted)).toEqual([false, false, true, false]);
  expect(minutesLeft(10, 0.4)).toBe(6);
  expect(minutesLeft(3, 0.99)).toBe(1);
});
