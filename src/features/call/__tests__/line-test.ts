import { arcLength } from '../components/CallLine';

describe('la ligne de l’appel', () => {
  it('sans hauteur, c’est la distance entre les deux', () => {
    expect(arcLength(240, 0)).toBeCloseTo(240, 5);
  });
  it('plus l’arc est haut, plus il est long, sans jamais dépasser le détour par le point de contrôle', () => {
    const flat = arcLength(240, 100);
    const high = arcLength(240, 290);
    expect(high).toBeGreaterThan(flat);
    expect(high).toBeLessThan(2 * Math.hypot(120, 290));
  });
});
