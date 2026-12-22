import { toneOf } from '../photo-tone';

const photo = (...parts: [number, number, number, number][]) => parts.flatMap(([n, r, g, b]) => Array.from({ length: n }, () => [r, g, b, 255]).flat());
const rgb = (v: string | null) => [1, 3, 5].map((i) => parseInt((v ?? '#000000').slice(i, i + 2), 16));

describe('toneOf', () => {
  it('prend la teinte la plus présente, pas le fond gris', () => {
    const [r, g, b] = rgb(toneOf(photo([300, 200, 200, 202], [200, 30, 90, 200], [60, 210, 60, 40])));
    expect(b).toBeGreaterThan(g);
    expect(g).toBeGreaterThan(r);
  });
  it('ne trouve rien dans une photo grise ou vide', () => {
    expect(toneOf(photo([576, 120, 121, 122]))).toBeNull();
    expect(toneOf([])).toBeNull();
  });
});
