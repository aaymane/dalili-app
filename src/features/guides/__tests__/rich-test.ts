import guides from '@/assets/content/guides.json';

import { parseRich } from '../rich';

describe('texte enrichi des guides', () => {
  it('lit un lien à l’intérieur d’un passage en gras', () => {
    expect(parseRich('**Crée ton compte sur [MesServices](https://a.fr).** Puis attends.')).toEqual([
      { text: 'Crée ton compte sur ', bold: true },
      { text: 'MesServices', url: 'https://a.fr', bold: true },
      { text: '.', bold: true },
      { text: ' Puis attends.' },
    ]);
  });

  it('garde le lexique, les liens simples et le gras', () => {
    expect(parseRich('La [[CAF]] : **vite**, [ici](/blog/apl)')).toEqual([
      { text: 'La ' },
      { text: 'CAF', term: 'CAF' },
      { text: ' : ' },
      { text: 'vite', bold: true },
      { text: ', ' },
      { text: 'ici', url: '/blog/apl' },
    ]);
  });

  it('aucun guide embarqué n’affiche du code de lien', () => {
    const bad: string[] = [];
    const walk = (o: unknown) => {
      if (typeof o === 'string') {
        const shown = parseRich(o).map((p) => p.text).join('');
        if (/\]\((https?:|\/)/.test(shown)) bad.push(shown.slice(0, 90));
      } else if (o && typeof o === 'object') Object.values(o).forEach(walk);
    };
    walk(guides);
    expect(bad).toEqual([]);
  });
});
