import { makeT } from '../copy';
import { buildScenario, persona } from '../scenario';

const NOW = new Date(2026, 11, 3, 10, 0);

describe('Labo V2 — situation fictive', () => {
  it("part du contenu du site : l'étape en cours est le visa, 14 jours avant l'échéance conseillée", () => {
    const s = buildScenario([], [], NOW);
    expect(s.current?.step.id).toBe('visa');
    expect(s.current?.inDays).toBe(persona.arrivalInDays - 60);
    expect(s.doneCount).toBe(6);
  });

  it('déduit le papier bloquant du parcours : pas de logement, donc pas d’attestation', () => {
    const s = buildScenario([], [], NOW);
    const byLabel = Object.fromEntries(s.needs.map((n) => [n.label, n.status]));
    expect(byLabel['Attestation de logement']).toBe('blocked');
    expect(byLabel['Attestation Campus France']).toBe('ready');
    expect(byLabel['Justificatif de ressources']).toBe('ready');
    expect(byLabel['Passeport valide']).toBe('check');
    expect(s.blockerStep?.step.id).toBe('logement');
  });

  it("avance quand une étape est faite, et le passeport se coche à la main", () => {
    const s = buildScenario(['visa'], ['Passeport valide'], NOW);
    expect(s.current?.step.id).toBe('logement');
    expect(s.doneCount).toBe(7);
  });

  it('a les mêmes clés de texte en français, arabe et anglais', () => {
    const vars = { name: 'X', n: 1, t: 2, date: 'd', step: 's', need: 'n', next: 'x', from: 'a', city: 'b', topics: 'c', h: 1, i: 1, p: 1, done: 1, total: 2, left: 1, term: 't', topic: 'o' };
    for (const lang of ['fr', 'ar', 'en'] as const) {
      const t = makeT(lang);
      expect(t('hello', vars)).not.toMatch(/\{\w+\}/);
      expect(t('blockerBody', vars)).not.toMatch(/\{\w+\}/);
    }
  });
});
