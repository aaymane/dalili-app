import { coverOf, DEFAULT_COVER } from '../cover';

describe('coverOf', () => {
  it('garde les couleurs choisies', () => expect(coverOf('#DC2626', '#14532D')).toEqual(['#DC2626', '#14532D']));
  it('remplace une couleur absente ou posée d’office', () => {
    expect(coverOf(null, null)).toEqual(DEFAULT_COVER);
    expect(coverOf('#DC2626', null)).toEqual(DEFAULT_COVER);
    expect(coverOf('#3D78FF', '#1f2850')).toEqual(DEFAULT_COVER);
  });
});
