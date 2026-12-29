/** Les icônes en verre : une forme pleine derrière, une forme de verre devant, quelques traits. Dessinées dans 48 × 48. */
export type GlassGlyph = { back: string; front: string; lines?: string };

const circ = (x: number, y: number, r: number) => `M${x - r} ${y} a${r} ${r} 0 1 0 ${r * 2} 0 a${r} ${r} 0 1 0 ${-r * 2} 0 Z`;
const box = (x: number, y: number, w: number, h: number, r: number) => `M${x + r} ${y} h${w - 2 * r} a${r} ${r} 0 0 1 ${r} ${r} v${h - 2 * r} a${r} ${r} 0 0 1 ${-r} ${r} h${2 * r - w} a${r} ${r} 0 0 1 ${-r} ${-r} v${2 * r - h} a${r} ${r} 0 0 1 ${r} ${-r} Z`;
/** Une forme en rayons : pétales, étoile, éclat. `edge` donne le rayon pour chaque angle. */
const polar = (x: number, y: number, edge: (a: number) => number) =>
  `${Array.from({ length: 120 }, (_, i) => {
    const a = (i / 120) * Math.PI * 2 - Math.PI / 2;
    const r = edge(a + Math.PI / 2);
    return `${i ? 'L' : 'M'}${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ')} Z`;

export const GLYPHS = {
  people: { back: `${circ(32, 14, 7.5)} M19 39 C19 29.5 25 25 32 25 C39 25 46 29.5 46 39 Q46 42 43 42 H22 Q19 42 19 39 Z`, front: `${circ(17.5, 18.5, 8.5)} M2 43 C2 33.5 9 29.5 17.5 29.5 C26 29.5 33 33.5 33 43 Q33 46 30 46 H5 Q2 46 2 43 Z` },
  tower: { back: circ(32, 17, 13), front: 'M20.5 3 Q22 1 23.5 3 C24 17 28 31 37 45 H28.5 C27.5 37 16.5 37 15.5 45 H7 C16 31 20 17 20.5 3 Z', lines: 'M16.8 23 H27.2 M13.8 31 H30.2' },
  star: { back: circ(31, 17, 13.5), front: polar(20, 27, (a) => 12.4 + 5.6 * Math.pow(Math.abs(Math.cos((5 * a) / 2)), 1.6) * 1.15) },
  code: { back: box(17, 4, 28, 25, 8), front: box(3, 14, 35, 29, 8), lines: 'M16 23 L10.5 28.5 L16 34 M25 23 L30.5 28.5 L25 34' },
  boat: { back: 'M25 5 Q25 1 28 3.5 C38 11 42 20 42 28 Q42 31 39 31 H25 Z', front: 'M21 12 Q21 8 18.5 11 C12.5 18 9 24 8 28 Q7.5 31 10 31 H21 Z M5 34.5 H43 Q46 34.5 45 37.5 C42.5 43.5 37 46 31 46 H17 C11 46 5.5 43.5 3 37.5 Q2 34.5 5 34.5 Z' },
  flower: { back: circ(33, 15, 12), front: polar(21, 27, (a) => 14 + 4.6 * Math.cos(5 * a)), lines: circ(21, 27, 4.6) },
  music: { back: circ(18, 28, 15.5), front: 'M18.5 12.5 Q18.5 10 21 9.4 L40 5.2 Q43 4.6 43 7.6 V33 A6.6 5.6 0 1 1 38 27.7 V16.5 L23.5 19.7 V38.5 A6.6 5.6 0 1 1 18.5 33.2 Z' },
  cup: { back: circ(33, 28, 13), front: 'M10 7 Q10 4 13 4 H33 Q36 4 36 7 V17 C36 25 31 30 25.5 31 V37 H31 Q34 37 34 40 V41 Q34 44 31 44 H15 Q12 44 12 41 V40 Q12 37 15 37 H20.5 V31 C15 30 10 25 10 17 Z', lines: 'M10 10 H5.5 C5 17 7 20 11 21.5 M36 10 H40.5 C41 17 39 20 35 21.5' },
  tea: { back: circ(33, 16, 12), front: 'M4 20 Q4 17 7 17 H32 Q35 17 35 20 V30 C35 39 29 45 19.5 45 C10 45 4 39 4 30 Z', lines: 'M35 22 H38 C44 22 44 33 38 33 H34.5 M15 12.5 C13 9.5 17 7.5 15 4 M24 12.5 C22 9.5 26 7.5 24 4' },
  leaf: { back: 'M23 40 C17 22 27 7 43 4 Q45 4 45 6 C46 23 38 36 23 40 Z', front: 'M4 13 Q4 11 6 11 C23 12 33 23 32 43 Q32 45 30 45 C13 44 3 31 4 13 Z', lines: 'M11 19 L27 39' },
  balloons: { back: 'M33 3 C40 3 45 8.5 45 15 C45 22 39.5 27.5 34.6 28.4 L36.4 32 H29.6 L31.4 28.4 C26.5 27.5 21 22 21 15 C21 8.5 26 3 33 3 Z', front: 'M17 9 C25 9 30.5 15 30.5 22.5 C30.5 30.5 24 36.5 18.8 37.4 L20.8 41.5 H13.2 L15.2 37.4 C10 36.5 3.5 30.5 3.5 22.5 C3.5 15 9 9 17 9 Z', lines: 'M17 42 C15 44 19 45 17 47.5 M10 21 C10.5 18 12.5 16 15 15.5' },
  paper: { back: box(19, 4, 25, 32, 7), front: box(5, 11, 28, 34, 7), lines: 'M12 21 H26 M12 28 H26 M12 35 H20' },
  home: { back: circ(33, 15, 12), front: 'M18.5 12.6 Q21 10.4 23.5 12.6 L38 25 Q39.5 26.5 39.5 28.5 V41 Q39.5 45 35.5 45 H6.5 Q2.5 45 2.5 41 V28.5 Q2.5 26.5 4 25 Z', lines: 'M16 44 V35 Q16 31.5 21 31.5 Q26 31.5 26 35 V44' },
  bag: { back: box(17, 5, 28, 26, 8), front: box(3, 17, 36, 28, 8), lines: 'M14 17 V13.5 Q14 10 17.5 10 H24.5 Q28 10 28 13.5 V17 M3 29 H39' },
  plane: { back: circ(18, 30, 14), front: 'M42.5 4 Q45.5 3.5 44.5 6.5 L33 42 Q31.8 45 30 42.4 L22.5 29 L6 21.5 Q3 20 6 18.6 Z', lines: 'M22.5 29 L33 16' },
  // Le départ : études, dossier, logement, inquiétudes.
  book: { back: 'M22 9 C28 4 36 3 43 5 Q45 5.6 45 8 V32 Q45 35 42 34.6 C35 33.6 28 35 22 39 Z', front: 'M24 14 C18 9 11 8 5 9.4 Q3 9.8 3 12 V38 Q3 41 6 40.6 C13 39.8 19 41 24 45 Z', lines: 'M9 18 C13 17.6 16 18.4 18.6 20 M9 26 C13 25.6 16 26.4 18.6 28' },
  cap: { back: 'M11 22 H37 V33 C37 39 31 42 24 42 C17 42 11 39 11 33 Z', front: 'M22.4 6.6 Q24 5.8 25.6 6.6 L44.6 16.4 Q46.6 17.6 44.6 18.8 L25.6 28.6 Q24 29.4 22.4 28.6 L3.4 18.8 Q1.4 17.6 3.4 16.4 Z', lines: 'M24 17.6 L40 22 V34' },
  flask: { back: circ(33, 17, 12), front: 'M14 4 H28 Q30.5 4 30.5 6.5 Q30.5 9 28 9 V19 L38.4 38 Q41.6 45 34.4 45 H7.6 Q0.4 45 3.6 38 L14 19 V9 Q11.5 9 11.5 6.5 Q11.5 4 14 4 Z', lines: 'M10.6 32 H31.4 M18 38.4 H18.1 M25 37 H25.1' },
  compass: { back: circ(31, 17, 13.5), front: circ(20.5, 27.5, 17.5), lines: 'M27.5 20.5 L23.6 30.6 L13.5 34.5 L17.4 24.4 Z' },
  hourglass: { back: circ(32, 24, 13), front: 'M8 3 H32 Q35 3 35 6 C35 15 30 19 25 24 C30 29 35 33 35 42 Q35 45 32 45 H8 Q5 45 5 42 C5 33 10 29 15 24 C10 19 5 15 5 6 Q5 3 8 3 Z', lines: 'M12.5 11 H27.5 M14 38 H26' },
  lens: { back: 'M27 29 L31 25 L43.6 37.6 Q46 40 43.4 43 Q40.4 46 37.6 43.6 L25 31 Z', front: circ(19.5, 19.5, 16.5), lines: 'M11.5 19.5 A8 8 0 0 1 19.5 11.5' },
  passport: { back: box(19, 3, 25, 34, 6), front: box(5, 9, 29, 36, 6), lines: `${circ(19.5, 23, 6.6)} M13.6 37 H25.4` },
  coin: { back: circ(32, 16, 13), front: circ(20, 28, 16.5), lines: 'M26 21.4 C22 18.6 15.4 20.6 15.4 28 C15.4 35.4 22 37.4 26 34.6 M11.6 25.8 H21.6 M11.6 30.2 H21' },
  heart: { back: circ(33, 14, 11.5), front: 'M20.5 45 C10 38 3 32 3 23 C3 16.6 7.6 12.4 12.6 12.4 C16 12.4 19 14.2 20.5 17.4 C22 14.2 25 12.4 28.4 12.4 C33.4 12.4 38 16.6 38 23 C38 32 31 38 20.5 45 Z', lines: 'M9 27 H15 L18 21.4 L23 32 L25.6 27 H32' },
  bubble: { back: box(18, 3, 27, 23, 9), front: 'M12 13 H29 Q38 13 38 22 V28 Q38 37 29 37 H20 L12.6 43.6 Q10 45.6 10 42.4 V36.8 Q3 35 3 28 V22 Q3 13 12 13 Z', lines: 'M12.5 25 H12.6 M20.5 25 H20.6 M28.5 25 H28.6' },
  pin: { back: 'M24 45 C12 45 6 42 6 38.4 C6 35 12 32.4 24 32.4 C36 32.4 42 35 42 38.4 C42 42 36 45 24 45 Z', front: 'M24 40 C14 30 9 24.4 9 17.4 C9 9 15.6 3 24 3 C32.4 3 39 9 39 17.4 C39 24.4 34 30 24 40 Z', lines: circ(24, 17.4, 5.4) },
  bell: { back: circ(34, 14, 10), front: 'M20.5 6 C29 6 33 12.4 33 20 V27 L37.4 33.6 Q39 37 35.4 37 H5.6 Q2 37 3.6 33.6 L8 27 V20 C8 12.4 12 6 20.5 6 Z', lines: 'M15.6 42 C18 44.6 23 44.6 25.4 42' },
  check: { back: circ(33, 15, 12), front: circ(20, 28, 16.5), lines: 'M12.6 28.4 L18 33.6 L27.6 22.8' },
} as const satisfies Record<string, GlassGlyph>;
export type GlyphName = keyof typeof GLYPHS;

/** Le signe choisi par le créateur (un emoji dans la base) et son icône. Inconnu : un groupe de gens. */
const FROM_EMOJI: Record<string, GlyphName> = {
  '🗼': 'tower', '🐘': 'boat', '🇲🇦': 'star', '🇩🇿': 'star', '🇹🇳': 'star', '💻': 'code', '🌹': 'flower', '🌿': 'leaf', '🎶': 'music', '⚽': 'cup', '🍵': 'tea', '🎾': 'cup',
  '🧺': 'tea', '🧾': 'paper', '🎉': 'balloons', '👋': 'people', '📚': 'paper', '💼': 'bag', '🏠': 'home', '✈️': 'plane', '🤝': 'people', '🏋️': 'cup',
};
export const glyphOf = (emoji: string): GlyphName => FROM_EMOJI[emoji] ?? 'people';

export type GlassIconProps = { name: GlyphName; size?: number; color: string; /** Posée sur une matière sombre : la forme du fond s'éclaire pour se détacher. */ onMatter?: boolean; /** À l'arrivée, les deux pièces se rejoignent, après ce délai (ms). */ assemble?: number; /** Choisie : les deux pièces s'écartent un peu. */ lit?: boolean };
