/** « #RRGGBB » → [r, g, b] entre 0 et 1, pour les uniformes des shaders. */
export function rgb(hex: string): number[] {
  const n = parseInt(hex.slice(1, 7), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
