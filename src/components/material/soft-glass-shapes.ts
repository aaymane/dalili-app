import { mix } from '@/lib/color';

/** Les formes et les couleurs du verre dépoli, communes au téléphone (Skia) et au web. */
export const FOLDER_TOP = 82;
const R = 18;

const hex = (v: string) => (/^#[0-9a-f]{6}$/i.test(v) ? v : '#245BFF');
/** Un nombre stable tiré de l'identifiant : la même matière à chaque ouverture. */
export const seedOf = (id: string) => [...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 9973, 7);

/** Chaud ou froid ? La veine est toujours de l'autre côté : c'est elle qui donne le relief. */
function warm(v: string) {
  const n = parseInt(v.slice(1), 16);
  return ((n >> 16) & 255) > (n & 255) + 30;
}
export function tint(colors: readonly [string, string]) {
  const main = hex(colors[0]);
  return { deep: mix(hex(colors[1]), '#061030', 0.72), main: mix(main, '#0A2A6E', 0.3), light: mix(main, '#FFFFFF', 0.42), vein: warm(main) ? '#8FC4FF' : '#F2A266' };
}

/** La façade : l'onglet à gauche, puis la pente douce vers la droite. */
export function folderFront(w: number, h: number, top: number) {
  const a = w * 0.4;
  const b = a + 34;
  const low = top + 24;
  return `M0 ${top + R} Q0 ${top} ${R} ${top} H${a - 6} C${a + 12} ${top} ${b - 24} ${low} ${b} ${low} H${w - R} Q${w} ${low} ${w} ${low + R} V${h - R} Q${w} ${h} ${w - R} ${h} H${R} Q0 ${h} 0 ${h - R} Z`;
}
/** Le dos : son onglet monte à droite, là où la façade descend. */
export function folderBack(w: number, h: number, top: number) {
  const a = w * 0.46;
  const b = a + 32;
  const low = top - 13;
  const high = top - 40;
  return `M0 ${low + R} Q0 ${low} ${R} ${low} H${a - 4} C${a + 14} ${low} ${b - 18} ${high} ${b + 4} ${high} H${w - R} Q${w} ${high} ${w} ${high + R} V${h - R} Q${w} ${h} ${w - R} ${h} H${R} Q0 ${h} 0 ${h - R} Z`;
}
/** Le billet : deux encoches vraiment découpées à la pliure. */
export function ticketShape(w: number, h: number, fold: number) {
  const r = 24;
  const n = 11;
  return `M${r} 0 H${w - r} Q${w} 0 ${w} ${r} V${fold - n} A${n} ${n} 0 0 0 ${w} ${fold + n} V${h - r} Q${w} ${h} ${w - r} ${h} H${r} Q0 ${h} 0 ${h - r} V${fold + n} A${n} ${n} 0 0 0 0 ${fold - n} V${r} Q0 0 ${r} 0 Z`;
}

/** Trois feuilles au plus, de la plus proche à la plus loin. `rise` : de combien elles montent en sortant. */
export function papersFor(count: number, w: number, h: number, top: number) {
  const pw = w * 0.62;
  return [
    { x: w * 0.33, up: 24, rot: 0.12, white: true },
    { x: w * 0.2, up: 45, rot: 0.01, white: false },
    { x: w * 0.06, up: 63, rot: -0.07, white: true },
  ]
    .slice(0, Math.min(3, count))
    .map((p, i) => ({ i, x: p.x, y: top - p.up, w: pw, h: Math.min(h - top + p.up - 18, pw * 1.1), rot: p.rot, white: p.white, rise: p.up + 14 }));
}

/** Un rectangle arrondi. */
export const roundBox = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`;
/** Le verre qui se lève en horizon : `from` est son point le plus haut, au milieu. */
export const arcPane = (w: number, h: number, from: number) => `M-2 ${from + 34} Q${w / 2} ${from - 34} ${w + 2} ${from + 34} V${h + 2} H-2 Z`;
