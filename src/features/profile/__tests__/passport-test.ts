import { slotsOf, type PassportStamp } from '@/features/journey/passport';
import type { JourneyItem } from '@/features/journey/store';

import { machineLines } from '../components/machine-lines';

const step = (id: string, tags: string[] = []) => ({ kind: 'official', step: { id, title: `Étape ${id}`, tags }, date: new Date(), done: false, current: false }) as unknown as JourneyItem;
const stamp = (key: string) => ({ key, label: key.toUpperCase() }) as unknown as PassportStamp;

describe('le passeport', () => {
  it('chaque étape a sa case, tamponnée ou non ; le prochain est signalé', () => {
    const s = slotsOf([step('visa', ['Visa']), step('caf')], [stamp('visa')], 'caf');
    expect(s.map((x) => [x.key, x.label, !!x.stamp, x.next])).toEqual([
      ['visa', 'VISA', true, false],
      ['caf', 'ÉTAPE CAF', false, true],
    ]);
  });
  it('les tâches perso faites et l’arrivée se tamponnent après, sans étape à ouvrir', () => {
    const s = slotsOf([step('visa')], [stamp('arrival')], null);
    expect(s[1]).toMatchObject({ key: 'arrival', next: false });
    expect(s[1].stepId).toBeUndefined();
  });
  it('les lignes du bas : 40 signes, sans accent, même sans rien savoir ou avec un nom arabe', () => {
    const [a, b] = machineLines({ name: 'Élodie Ben-Saïd', from: 'Alger', to: 'Lyon', arrival: '2027-01-09' });
    expect(a).toBe('DALILI<<ELODIE<BEN<SAID'.padEnd(40, '<'));
    expect(b).toBe('ALGER<<LYON<<20270109'.padEnd(40, '<'));
    for (const l of machineLines({ name: 'سلمى', from: '', to: '', arrival: null })) expect(l).toMatch(/^[A-Z0-9<]{40}$/);
  });
});
