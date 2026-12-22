import { mix } from './color';

/**
 * La couleur qui résume une photo, à partir de ses pixels (R, V, B, A) : la teinte la plus présente, les gris et les
 * noirs comptant peu. Rien si la photo est grise.
 */
export function toneOf(px: ArrayLike<number>): string | null {
  const bins = Array.from({ length: 12 }, () => ({ n: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i + 3 < px.length; i += 4) {
    const [r, g, b] = [px[i], px[i + 1], px[i + 2]];
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b);
    if (px[i + 3] < 128 || max < 40 || d < 24) continue;
    const h = max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const weight = (d / max) * (max / 255);
    const bin = bins[Math.floor(h * 2) % 12];
    bin.n += weight;
    bin.r += r * weight;
    bin.g += g * weight;
    bin.b += b * weight;
  }
  const best = bins.reduce((x, y) => (y.n > x.n ? y : x));
  if (!best.n || best.n < px.length / 4 / 60) return null;
  const [r, g, b] = [best.r / best.n, best.g / best.n, best.b / best.n];
  // Même teinte, mais franche et assez claire pour vivre dans la matière.
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const fix = (v: number) => Math.round((0.18 + 0.82 * ((v - min) / (max - min))) * 214).toString(16).padStart(2, '0');
  return `#${fix(r)}${fix(g)}${fix(b)}`;
}

/** Les deux couleurs d'une matière à partir d'une seule. */
export const matterOf = (tone: string) => [tone, mix(tone, '#0A1440', 0.85)] as const;
