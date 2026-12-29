import core from '../../../../assets/content/core.json';
import { typo } from '@/lib/typo';

import { coverOf } from '../covers';

describe('miniatures des guides', () => {
  it('chaque guide embarqué a son image', () => {
    const missing = core.manifest.guides.map((g: { slug: string }) => g.slug).filter((s: string) => coverOf(s) === undefined);
    expect(missing).toEqual([]);
  });
  it('un guide inconnu n’en a pas (l’icône de sa catégorie prend la place)', () => {
    expect(coverOf('pas-encore-publie')).toBeUndefined();
  });
  it('un montant ne se coupe plus de son €', () => {
    expect(typo('Montant : 105 €')).toBe('Montant\u00a0: 105\u00a0€');
  });
});
