import type { MentorRequest } from '../../api';
import { emptyNotebook, keyOf, mergeNotebooks, nudgesOf, studentsOf, toNotebook } from '../model';

const NOW = new Date('2026-12-22T10:00:00Z').getTime();
const at = (hours: number) => new Date(NOW + hours * 3_600_000).toISOString();
const req = (id: string, hours: number, status: MentorRequest['status'], extra: Partial<MentorRequest> = {}): MentorRequest => ({
  id, startsAt: at(hours), topic: 'Visa', status, student: 'Amine D.', city: 'Alger', country: null, ...extra,
});

describe('carnet du mentor', () => {
  it('range les appels par étudiant, le prochain appel d’abord', () => {
    const list = studentsOf([req('a', -48, 'done'), req('b', 24, 'confirmed'), req('c', 2, 'confirmed', { student: 'Hiba S.', city: 'Tunis' }), req('d', 5, 'pending', { student: 'Aymen A.' })], NOW);
    expect(list.map((s) => s.name)).toEqual(['Hiba S.', 'Amine D.']);
    expect(list[1].next?.id).toBe('b');
    expect(list[1].last?.id).toBe('a');
  });

  it('ne mélange pas deux étudiants du même nom quand la base donne leur clé', () => {
    expect(studentsOf([req('a', 1, 'confirmed', { studentKey: 'k1' }), req('b', 2, 'confirmed', { studentKey: 'k2' })], NOW)).toHaveLength(2);
  });

  it('propose de répondre, de préparer et de noter, puis se tait quand c’est noté', () => {
    const list = [req('p', 30, 'pending'), req('c', 40, 'confirmed', { student: 'Hiba S.' }), req('d', -24, 'done', { student: 'Lina K.' })];
    expect(nudgesOf(list, {}, 3, true, NOW).map((n) => n.kind)).toEqual(['note', 'answer', 'prepare']);
    expect(nudgesOf(list, { [keyOf(list[1])]: 'ok', [keyOf(list[2])]: 'vu' }, 3, true, NOW).map((n) => n.kind)).toEqual(['answer']);
    expect(nudgesOf([], {}, 0, true, NOW).map((n) => n.kind)).toEqual(['slots']);
    expect(nudgesOf([], {}, 0, false, NOW)).toEqual([]);
  });

  it('fusionne sans rien perdre et accepte un contenu abîmé', () => {
    const merged = mergeNotebooks({ notes: { a: 'serveur', b: 'b' }, tasks: [{ id: '1', text: 'x', done: false }], replies: [] }, { notes: { a: 'ici' }, tasks: [{ id: '1', text: 'x', done: true }, { id: '2', text: 'y', done: false }], replies: [] });
    expect(merged.notes).toEqual({ a: 'ici', b: 'b' });
    expect(merged.tasks.map((t) => [t.id, t.done])).toEqual([['1', true], ['2', false]]);
    expect(toNotebook({ notes: [], tasks: 'non' })).toEqual(emptyNotebook);
  });
});
