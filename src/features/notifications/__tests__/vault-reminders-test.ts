import { planVaultReminders } from '../reminders';

const NOW = new Date(2026, 11, 1, 12, 0);

describe('rappels des papiers du coffre', () => {
  it('3 mois, 1 mois et 1 semaine avant, à 10 h, du plus proche au plus lointain', () => {
    const list = planVaultReminders([{ id: 'titre', expiresOn: '2027-06-30' }], NOW);
    expect(list.map((r) => r.id)).toEqual(['vault:titre:90', 'vault:titre:30', 'vault:titre:7']);
    expect(list[0].date).toEqual(new Date(2027, 3, 1, 10, 0));
    expect(list[1].date).toEqual(new Date(2027, 4, 31, 10, 0));
    expect(list[2].date).toEqual(new Date(2027, 5, 23, 10, 0));
    expect(list[0].url).toBe('/(app)/outils/documents/fichier/titre');
  });

  it('discrets : l’écran verrouillé ne montre jamais le nom du papier', () => {
    const [r] = planVaultReminders([{ id: 'p', expiresOn: '2027-06-30' }], NOW);
    expect(r.title).toBe('Un de tes papiers expire dans 3 mois');
    expect(`${r.title} ${r.body}`).not.toMatch(/passeport|titre de séjour/i);
  });

  it('rien pour un papier sans date ou déjà expiré, seulement les rappels encore à venir', () => {
    const list = planVaultReminders(
      [
        { id: 'sans', expiresOn: null },
        { id: 'vieux', expiresOn: '2026-01-01' },
        { id: 'proche', expiresOn: '2026-12-20' },
      ],
      NOW,
    );
    expect(list.map((r) => r.id)).toEqual(['vault:proche:7']);
  });

  it('au plus 6, les plus proches (la place restante sous la limite d’iOS)', () => {
    const papers = Array.from({ length: 5 }, (_, i) => ({ id: `p${i}`, expiresOn: `2028-0${i + 1}-15` }));
    const list = planVaultReminders(papers, NOW);
    expect(list).toHaveLength(6);
    expect(list.map((r) => r.date.getTime())).toEqual([...list.map((r) => r.date.getTime())].sort((a, b) => a - b));
  });
});
