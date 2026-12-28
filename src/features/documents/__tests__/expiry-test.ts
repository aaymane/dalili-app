import { expiryOf, fromISODate, needingAttention } from '../expiry';
import { expiryBadge, expiryLabel } from '../format';
import type { VaultDoc } from '../store';

const NOW = new Date(2026, 11, 1, 18, 30);
const doc = (id: string, expiresOn: string | null): VaultDoc => ({
  id,
  category: 'identity',
  kind: null,
  title: id,
  type: 'image/jpeg',
  size: 1000,
  createdAt: '2026-11-08T10:00:00Z',
  path: `${id}.jpg`,
  expiresOn,
});

describe('date d’expiration d’un papier', () => {
  it('lit « 2027-03-12 » au jour près, sans décalage de fuseau', () => {
    expect(fromISODate('2027-03-12')).toEqual(new Date(2027, 2, 12));
    expect(fromISODate('n’importe quoi')).toBeNull();
  });

  it('expiré, aujourd’hui, bientôt (3 mois) ou tranquille', () => {
    expect(expiryOf(doc('a', null), NOW)).toBeNull();
    expect(expiryOf(doc('a', '2026-11-30'), NOW)).toEqual({ days: -1, status: 'expired' });
    expect(expiryOf(doc('a', '2026-12-01'), NOW)).toEqual({ days: 0, status: 'soon' });
    expect(expiryOf(doc('a', '2027-03-01'), NOW)).toEqual({ days: 90, status: 'soon' });
    expect(expiryOf(doc('a', '2027-03-02'), NOW)).toEqual({ days: 91, status: 'ok' });
  });

  it('le plus urgent d’abord, sans les papiers tranquilles ni ceux sans date', () => {
    const list = needingAttention([doc('loin', '2029-01-01'), doc('bientot', '2027-01-10'), doc('expire', '2026-10-01'), doc('sans', null)], NOW);
    expect(list.map((x) => x.doc.id)).toEqual(['expire', 'bientot']);
  });
});

describe('libellés', () => {
  beforeAll(() => jest.useFakeTimers({ now: NOW }));
  afterAll(() => jest.useRealTimers());

  it('la ligne de la fiche', () => {
    expect(expiryLabel(doc('a', null))).toBe('Ajoute-la pour être prévenu·e avant');
    expect(expiryLabel(doc('a', '2027-03-12'))).toBe('12 mars 2027 · dans 101 jours');
    expect(expiryLabel(doc('a', '2027-08-01'))).toBe('1er août 2027 · dans 8 mois');
    expect(expiryLabel(doc('a', '2028-12-01'))).toBe('1er décembre 2028 · dans 2 ans');
    expect(expiryLabel(doc('a', '2026-12-02'))).toBe('2 décembre 2026 · dans 1 jour');
    expect(expiryLabel(doc('a', '2026-11-01'))).toBe('Expiré le 1er novembre 2026');
  });

  it('le badge, seulement quand il faut s’en occuper', () => {
    expect(expiryBadge(doc('a', '2028-01-01'))).toBeNull();
    expect(expiryBadge(doc('a', '2026-12-21'))).toEqual({ label: 'Expire dans 20 jours', tone: 'warning' });
    expect(expiryBadge(doc('a', '2026-12-01'))).toEqual({ label: 'Expire aujourd’hui', tone: 'warning' });
    expect(expiryBadge(doc('a', '2026-01-01'))).toEqual({ label: 'Expiré', tone: 'danger' });
  });
});
