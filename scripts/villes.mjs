// Dessine la silhouette de chaque ville (aube et soir) : node scripts/villes.mjs <dossier> [ville…]
// Tout est tracé ici, à la main : aucune photo, aucun droit d'image. Sortie en PNG, puis cwebp.
import { writeFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(process.env.RACINE ? `${process.env.RACINE}/package.json` : import.meta.url);
const CK = await require('canvaskit-wasm/bin/canvaskit.js')();
const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error('Il manque le dossier de sortie.');
mkdirSync(out, { recursive: true });

const W = 1200, H = 900, G = 560; // G : la ligne du sol, sous laquelle les cartes posent leur verre.
const col = (h, a = 1) => CK.Color(parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), a);
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const MOODS = {
  aube: { sky: ['#071033', '#17399A', '#6C9BF5', '#FFD3B4'], at: [0, 0.3, 0.52, 0.64], sun: '#FFB48A', sunA: 0.95, far: '#7FA3EE', mid: '#2C57BE', near: '#0C1D55', mono: ['#3B66CC', '#10246A'], rim: '#FFD9C0', lit: 0.16, stars: 0.35 },
  soir: { sky: ['#030716', '#0A1A4F', '#1E3F9C', '#5A7FDB'], at: [0, 0.3, 0.52, 0.66], sun: '#7FA6FF', sunA: 0.4, far: '#2B4DA6', mid: '#14296F', near: '#070F30', mono: ['#23418F', '#0A1645'], rim: '#A8C7FF', lit: 0.5, stars: 1 },
};
const paint = (c, o = {}) => {
  const p = new CK.Paint();
  p.setAntiAlias(true);
  if (c) p.setColor(c);
  if (o.stroke) { p.setStyle(CK.PaintStyle.Stroke); p.setStrokeWidth(o.stroke); p.setStrokeCap(CK.StrokeCap.Round); }
  if (o.blur) p.setMaskFilter(CK.MaskFilter.MakeBlur(CK.BlurStyle.Normal, o.blur, true));
  if (o.shader) p.setShader(o.shader);
  return p;
};
const path = (d) => { const p = CK.Path.MakeFromSVGString(d); if (!p) throw new Error('tracé illisible : ' + d.slice(0, 80)); return p; };
const vgrad = (y0, y1, colors, pos) => CK.Shader.MakeLinearGradient([0, y0], [0, y1], colors, pos ?? null, CK.TileMode.Clamp);

// Petites formes, posées sur leur base.
const rect = (x, y, w, h) => `M${x} ${y}h${w}v${h}h${-w}Z`;
const box = (cx, base, w, h) => rect(cx - w / 2, base - h, w, h);
const tri = (cx, base, w, h) => `M${cx - w / 2} ${base}L${cx} ${base - h}L${cx + w / 2} ${base}Z`;
const dome = (cx, base, w, h) => `M${cx - w / 2} ${base}C${cx - w / 2} ${base - h * 0.75} ${cx - w * 0.2} ${base - h} ${cx} ${base - h}C${cx + w * 0.2} ${base - h} ${cx + w / 2} ${base - h * 0.75} ${cx + w / 2} ${base}Z`;
const arch = (cx, base, w, h) => `M${cx - w / 2} ${base}V${base - h + w / 2}A${w / 2} ${w / 2} 0 0 1 ${cx + w / 2} ${base - h + w / 2}V${base}Z`;
const tower = (cx, base, w, h, tip, over = 1.15) => box(cx, base, w, h) + tri(cx, base - h, w * over, tip);
const row = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join('');
const ridge = (pts, base = G + 20) => `M${pts[0][0]} ${base}` + pts.map(([x, y]) => `L${x} ${y}`).join('') + `L${pts.at(-1)[0]} ${base}Z`;

/** Une rangée de toits propre à la région : `mansarde`, `tuile`, `pignon`, `colombage`, `ardoise`. */
function roofs(kind, r, base, lo, hi, step) {
  let d = ''; const boxes = [];
  for (let x = -30; x < W + 30; ) {
    const w = step * (0.7 + r() * 0.75), h = lo + r() * (hi - lo), y = base - h;
    boxes.push([x, y, w, h]);
    if (kind === 'mansarde') d += `M${x} ${base}V${y}L${x + w * 0.09} ${y - 26}H${x + w * 0.91}L${x + w} ${y}V${base}Z` + rect(x + w * 0.2, y - 44, 12, 22) + rect(x + w * 0.68, y - 40, 16, 18);
    else if (kind === 'tuile') d += `M${x - 4} ${base}V${y}L${x + w * 0.5} ${y - w * 0.16}L${x + w + 4} ${y}V${base}Z` + (r() > 0.6 ? rect(x + w * 0.7, y - w * 0.16, 10, 20) : '');
    else if (kind === 'pignon') { const s = w / 7; d += `M${x} ${base}V${y}` + [1, 2, 3].map((k) => `h${s}v${-16}`).join('') + `h${s}` + [1, 2, 3].map(() => `v16h${s}`).join('') + `V${base}Z`; }
    else if (kind === 'colombage') d += `M${x} ${base}V${y}L${x + w / 2} ${y - w * 0.4}L${x + w} ${y}V${base}Z` + rect(x + w * 0.68, y - w * 0.34, 9, 24);
    else d += `M${x} ${base}V${y}L${x + w * 0.16} ${y - 34}H${x + w * 0.84}L${x + w} ${y}V${base}Z` + rect(x + w * 0.12, y - 50, 11, 34);
    x += w + (r() > 0.8 ? 8 : 0);
  }
  return { d, boxes };
}
const bridge = (n, y, span, thick, x0 = 0) => {
  let d = rect(x0 - 40, y, n * span + 80, thick);
  for (let i = 0; i <= n; i++) d += `M${x0 + i * span - 15} ${y + thick - 1}h30l6 ${54}h-42Z`;
  for (let i = 0; i < n; i++) { const a = x0 + i * span + 13, b = x0 + (i + 1) * span - 13; d += `M${a} ${y + thick - 1}V${y + thick + 32}Q${(a + b) / 2} ${y + thick - 24} ${b} ${y + thick + 32}V${y + thick - 1}Z`; }
  return d;
};
const palm = (x, base, h) => `M${x - 4} ${base}Q${x + 6} ${base - h / 2} ${x - 2} ${base - h}h6Q${x + 13} ${base - h / 2} ${x + 6} ${base}Z` + [[-58, 18], [-46, -16], [-16, -34], [20, -34], [50, -14], [60, 20]].map(([a, b]) => `M${x} ${base - h}Q${x + a * 0.55} ${base - h + b - 22} ${x + a} ${base - h + b}Q${x + a * 0.5} ${base - h + b - 6} ${x} ${base - h + 5}Z`).join('');

/** `mono` : le monument (devant le soleil) ; `lines` : ses détails éclairés ; `holes` : ses ouvertures. */
const C = 600;
const CITIES = {
  paris: { roof: 'mansarde', water: 'river', mono: [
    `M${C - 128} ${G}C${C - 78} ${G - 70} ${C - 52} ${G - 130} ${C - 40} ${G - 190}H${C + 40}C${C + 52} ${G - 130} ${C + 78} ${G - 70} ${C + 128} ${G}H${C + 76}C${C + 60} ${G - 62} ${C - 60} ${G - 62} ${C - 76} ${G}Z`,
    `M${C - 36} ${G - 190}C${C - 18} ${G - 260} ${C - 10} ${G - 340} ${C - 6} ${G - 410}H${C + 6}C${C + 10} ${G - 340} ${C + 18} ${G - 260} ${C + 36} ${G - 190}Z`,
    rect(C - 88, G - 100, 176, 11), rect(C - 52, G - 200, 104, 11), rect(C - 13, G - 416, 26, 9), box(C, G - 416, 10, 16), box(C, G - 430, 3, 34)].join(''),
    lines: `M${C - 96} ${G - 20}L${C - 58} ${G - 96}M${C - 72} ${G - 90}L${C + 72} ${G - 90}M${C - 60} ${G - 106}L${C + 34} ${G - 188}M${C + 60} ${G - 106}L${C - 34} ${G - 188}M${C - 32} ${G - 204}L${C + 17} ${G - 262}L${C - 14} ${G - 300}L${C + 10} ${G - 344}L${C - 6} ${G - 384}M${C + 32} ${G - 204}L${C - 17} ${G - 262}L${C + 14} ${G - 300}L${C - 10} ${G - 344}L${C + 6} ${G - 384}M${C + 96} ${G - 20}L${C + 58} ${G - 96}` },
  lyon: { roof: 'tuile', water: 'river', bridge: 6,
    hill: [[-20, G - 40], [150, G - 104], [330, G - 168], [470, G - 192], [730, G - 192], [860, G - 150], [1000, G - 84], [1220, G - 30]],
    mono: [box(C, G - 186, 176, 86), tri(C, G - 272, 92, 34), tower(C - 98, G - 186, 36, 128, 16), tower(C + 98, G - 186, 36, 128, 16), tower(C - 62, G - 186, 28, 104, 12), tower(C + 62, G - 186, 28, 104, 12), box(C - 98, G - 320, 42, 8), box(C + 98, G - 320, 42, 8), `M${C + 186} ${G - 176}L${C + 197} ${G - 350}h4L${C + 212} ${G - 176}Z`].join(''),
    holes: row(3, (i) => arch(C - 30 + i * 30, G - 190, 18, 52)) + [-98, 98].map((k) => arch(C + k, G - 262, 13, 36)).join(''),
    back: [box(1010, G, 62, 250), tri(1010, G - 250, 62, 46), box(1096, G, 58, 190), box(180, G, 46, 90)].join('') },
  marseille: { roof: 'tuile', water: 'sea', boats: true,
    hill: [[60, G + 10], [210, G - 40], [360, G - 118], [470, G - 176], [540, G - 196], [690, G - 196], [770, G - 150], [900, G - 70], [1060, G + 10]],
    mono: [box(C + 40, G - 190, 130, 74), dome(C + 62, G - 264, 74, 48), box(C + 62, G - 310, 12, 16), box(C - 44, G - 190, 56, 150), box(C - 44, G - 340, 66, 9), box(C - 44, G - 348, 40, 36), dome(C - 44, G - 384, 34, 18), box(C - 44, G - 398, 12, 36), dome(C - 44, G - 432, 10, 12)].join(''),
    holes: arch(C - 44, G - 270, 20, 44) + row(3, (i) => arch(C + 14 + i * 28, G - 198, 14, 36)), lines: row(5, (i) => `M${C - 71} ${G - 206 - i * 26}h54`) },
  bordeaux: { roof: 'ardoise', water: 'river', bridge: 9,
    mono: [box(C, G, 104, 168), tri(C, G - 168, 118, 40), box(C, G - 160, 58, 90), `M${C - 34} ${G - 246}L${C} ${G - 430}L${C + 34} ${G - 246}Z`, tri(C - 42, G - 168, 20, 70), tri(C + 42, G - 168, 20, 70), tri(C - 28, G - 240, 12, 46), tri(C + 28, G - 240, 12, 46), box(C, G - 424, 3, 24)].join(''),
    holes: arch(C, G - 172, 26, 66) + arch(C, G - 40, 40, 84),
    back: [box(300, G, 210, 118), dome(300, G - 118, 90, 40), box(214, G, 34, 138), box(386, G, 34, 138), box(930, G, 70, 150), `M880 ${G}C872 ${G - 90} 900 ${G - 200} 962 ${G - 214}C1000 ${G - 190} 984 ${G - 80} 990 ${G}Z`].join('') },
  toulouse: { roof: 'tuile', water: 'river', bridge: 7,
    mono: [box(C, G, 236, 96), tri(C, G - 96, 250, 26), ...[0, 1, 2, 3, 4].map((k) => box(C, G - 108 - k * 46, 104 - k * 13, 48) + box(C, G - 152 - k * 46, 112 - k * 13, 7)), tri(C, G - 340, 50, 82), box(C, G - 418, 3, 26)].join(''),
    holes: [0, 1, 2, 3, 4].map((k) => [-1, 0, 1].map((i) => arch(C + i * (30 - k * 4), G - 114 - k * 46, 13 - k, 31)).join('')).join(''),
    back: [box(236, G, 130, 92), dome(236, G - 92, 110, 78), box(236, G - 168, 18, 30), dome(236, G - 196, 18, 12)].join('') },
  nantes: { roof: 'ardoise', water: 'river',
    mono: [`M${C - 58} ${G}L${C - 26} ${G - 250}H${C + 26}L${C + 58} ${G}H${C + 40}L${C + 14} ${G - 226}H${C - 14}L${C - 40} ${G}Z`, box(C, G - 246, 66, 26), rect(C - 170, G - 304, 430, 26), box(C - 148, G - 262, 68, 44), box(C + 6, G - 300, 56, 40), `M${C - 170} ${G - 304}L${C} ${G - 384}L${C + 260} ${G - 304}L${C} ${G - 374}Z`, rect(C + 196, G - 280, 4, 84), box(C + 198, G - 176, 22, 22)].join(''),
    lines: `M${C - 44} ${G - 60}L${C + 32} ${G - 130}M${C + 44} ${G - 60}L${C - 32} ${G - 130}M${C - 32} ${G - 140}L${C + 22} ${G - 216}M${C + 32} ${G - 140}L${C - 22} ${G - 216}` + row(14, (i) => `M${C - 164 + i * 30} ${G - 281}l15 -20l15 20`),
    back: [box(944, G, 70, 268), box(276, G, 150, 96), tower(220, G, 48, 126, 58), tower(332, G, 48, 126, 58)].join('') },
  strasbourg: { roof: 'colombage', water: 'river',
    mono: [box(C, G, 158, 230), box(C, G - 224, 166, 9), box(C - 42, G - 226, 66, 92), `M${C - 74} ${G - 312}L${C - 42} ${G - 436}L${C - 10} ${G - 312}Z`, box(C - 42, G - 428, 4, 30), tri(C - 72, G - 300, 12, 50), tri(C - 12, G - 300, 12, 50), tri(C - 74, G - 226, 12, 30), tri(C + 76, G - 226, 12, 30), box(C + 74, G - 228, 6, 22), box(C + 40, G - 228, 5, 18)].join(''),
    holes: arch(C, G, 40, 74) + arch(C - 54, G, 22, 50) + arch(C + 54, G, 22, 50) + `M${C - 27} ${G - 122}a27 27 0 1 0 54 0a27 27 0 1 0 -54 0Z` + arch(C - 42, G - 236, 22, 66) },
  lille: { roof: 'pignon', water: null,
    mono: [box(C, G, 74, 296), box(C, G - 290, 90, 12), box(C, G - 300, 56, 44), box(C, G - 342, 66, 7), dome(C, G - 346, 48, 38), box(C, G - 382, 18, 22), tri(C, G - 402, 24, 44), tri(C - 38, G - 300, 14, 34), tri(C + 38, G - 300, 14, 34), box(C - 116, G, 150, 118), box(C + 116, G, 150, 118)].join(''),
    holes: `M${C - 20} ${G - 246}a20 20 0 1 0 40 0a20 20 0 1 0 -40 0Z` + arch(C, G - 306, 20, 30) + row(3, (i) => arch(C, G - 60 - i * 48, 15, 32)),
    back: [box(980, G, 60, 210), `M182 ${G}V${G - 190}h30v-30h44v220Z`].join('') },
  nice: { roof: 'tuile', water: 'sea', palms: true, ranges: [[[0, G - 60], [140, G - 180], [280, G - 120], [430, G - 236], [560, G - 160], [760, G - 262], [930, G - 170], [1060, G - 226], [1200, G - 120]]],
    mono: [box(C + 40, G, 300, 138), rect(C - 116, G - 148, 312, 11), row(6, (i) => box(C - 62 + i * 44, G - 146, 22, 20)), box(C - 104, G, 92, 176), box(C - 104, G - 172, 104, 9), dome(C - 104, G - 180, 90, 74), box(C - 104, G - 250, 22, 22), dome(C - 104, G - 270, 24, 20), box(C - 104, G - 286, 3, 22)].join(''),
    holes: row(6, (i) => arch(C - 46 + i * 42, G - 16, 20, 42) + arch(C - 46 + i * 42, G - 82, 15, 34)) + arch(C - 104, G - 100, 24, 46) },
  montpellier: { roof: 'tuile', water: null,
    mono: [box(C, G, 186, 226), box(C, G - 220, 206, 14), box(C, G - 234, 160, 40), box(C, G - 272, 174, 8)].join(''),
    holes: arch(C, G, 78, 160) + rect(C - 76, G - 176, 26, 44) + rect(C + 50, G - 176, 26, 44),
    back: row(12, (i) => { const x = i < 6 ? i * 84 - 10 : 716 + (i - 6) * 84; return rect(x, G - 176, 86, 14) + rect(x, G - 92, 86, 10) + rect(x, G - 170, 14, 170) + rect(x + 42, G - 170, 10, 82); }) },
  rennes: { roof: 'colombage', water: null,
    mono: [box(C, G, 178, 190), box(C - 62, G, 62, 300), box(C + 62, G, 62, 300), box(C - 62, G - 200, 72, 8), box(C + 62, G - 200, 72, 8), box(C - 62, G - 296, 72, 9), box(C + 62, G - 296, 72, 9), dome(C - 62, G - 304, 44, 30), dome(C + 62, G - 304, 44, 30), box(C - 62, G - 332, 8, 18), box(C + 62, G - 332, 8, 18), tri(C, G - 190, 66, 40)].join(''),
    holes: arch(C, G, 34, 78) + [-62, 62].map((k) => arch(C + k, G - 220, 22, 54) + arch(C + k, G - 118, 20, 52)).join('') },
  grenoble: { roof: 'ardoise', water: 'river', ranges: [
      [[0, G - 210], [110, G - 330], [210, G - 262], [360, G - 420], [470, G - 316], [610, G - 446], [740, G - 330], [880, G - 408], [1010, G - 286], [1120, G - 352], [1200, G - 280]],
      [[0, G - 120], [150, G - 200], [330, G - 130], [540, G - 214], [760, G - 262], [900, G - 236], [1060, G - 130], [1200, G - 150]]], snow: true,
    mono: [box(806, G - 236, 116, 34), box(766, G - 236, 26, 52), box(850, G - 236, 30, 44), ...[0, 1, 2, 3].map((i) => { const x = 400 + i * 38, y = G - 130 - i * 14; return `M${x - 15} ${y}a15 15 0 1 0 30 0a15 15 0 1 0 -30 0Z` + rect(x - 1.5, y - 28, 3, 16); })].join(''),
    lines: `M250 ${G - 96}L752 ${G - 262}` },
  'clermont-ferrand': { roof: 'ardoise', water: null, ranges: [[[0, G - 110], [160, G - 150], [300, G - 128], [430, G - 196], [560, G - 286], [610, G - 300], [680, G - 294], [800, G - 212], [930, G - 150], [1060, G - 176], [1200, G - 120]]],
    mono: [box(C, G, 150, 176), tri(C, G - 176, 78, 48), box(C - 58, G, 46, 226), box(C + 58, G, 46, 226), tri(C - 58, G - 222, 48, 176), tri(C + 58, G - 222, 48, 176), ...[-80, -36, 36, 80].map((k) => tri(C + k, G - 220, 10, 44))].join(''),
    holes: arch(C, G, 36, 70) + `M${C - 21} ${G - 118}a21 21 0 1 0 42 0a21 21 0 1 0 -42 0Z` + [-58, 58].map((k) => arch(C + k, G - 140, 16, 62)).join('') },
  dijon: { roof: 'ardoise', water: null,
    mono: [box(C, G, 360, 108), `M${C - 184} ${G - 106}L${C - 160} ${G - 152}H${C + 160}L${C + 184} ${G - 106}Z`, box(C + 34, G, 74, 330), box(C + 34, G - 324, 86, 10), row(5, (i) => box(C - 0 + i * 17, G - 332, 9, 12)), box(C + 56, G - 330, 22, 34), tri(C + 56, G - 364, 26, 22), box(C, G, 84, 132), tri(C, G - 132, 100, 26)].join(''),
    holes: row(3, (i) => arch(C + 34, G - 176 - i * 48, 20, 34)) + row(4, (i) => arch(C - 156 + i * 34, G - 20, 17, 54)) + row(3, (i) => arch(C + 92 + i * 32, G - 20, 17, 54)),
    back: tower(250, G, 40, 190, 120) + tower(960, G, 44, 140, 90) },
  caen: { roof: 'ardoise', water: null,
    mono: [box(C, G, 190, 170), tri(C, G - 170, 96, 44), box(C - 64, G, 56, 262), box(C + 64, G, 56, 262), tri(C - 64, G - 258, 58, 150), tri(C + 64, G - 258, 58, 150), ...[-90, -40, 40, 90].map((k) => tri(C + k, G - 256, 12, 46)), tower(C + 176, G, 26, 170, 92), tower(C + 226, G, 22, 150, 84), box(C + 170, G, 180, 110)].join(''),
    holes: arch(C, G, 36, 66) + [-64, 64].map((k) => arch(C + k, G - 176, 14, 62) + arch(C + k, G - 96, 14, 46)).join('') + row(3, (i) => arch(C - 26 + i * 26, G - 92, 12, 34)) },
  france: { roof: 'ardoise', water: 'river', ranges: [[[0, G - 90], [200, G - 150], [420, G - 110], [640, G - 170], [860, G - 116], [1050, G - 156], [1200, G - 96]]],
    mono: [box(C + 70, G, 170, 96), `M${C - 16} ${G - 94}L${C + 10} ${G - 146}H${C + 136}L${C + 158} ${G - 94}Z`, tower(C - 46, G, 62, 190, 150), box(C - 46, G - 336, 3, 30)].join(''),
    holes: arch(C - 46, G - 126, 20, 44) + row(4, (i) => arch(C + 14 + i * 36, G - 24, 14, 46)) },
};

function draw(id, moodName) {
  const m = MOODS[moodName], city = CITIES[id], r = rng([...id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 99991 + 3);
  const surface = CK.MakeSurface(W, H), cv = surface.getCanvas();
  cv.drawPaint(paint(null, { shader: vgrad(0, H, m.sky.map((c) => col(c)), m.at) }));
  for (let i = 0; i < 150; i++) { const y = r() * 330; cv.drawCircle(r() * W, y, 0.6 + r() * 1.5, paint(col('#FFFFFF', (0.2 + r() * 0.7) * m.stars * (1 - y / 360)))); }
  // Le soleil, toujours derrière le monument.
  const sun = (rad, a) => cv.drawPaint(paint(null, { shader: CK.Shader.MakeRadialGradient([C, G - 40], rad, [col(m.sun, a), col(m.sun, a * 0.4), col(m.sun, 0)], [0, 0.35, 1], CK.TileMode.Clamp) }));
  sun(620, m.sunA * 0.62); sun(230, m.sunA * 0.7);

  const fill = (d, top, bottom, y0, y1) => cv.drawPath(path(d), paint(null, { shader: vgrad(y0, y1, [col(top), col(bottom)]) }));
  const haze = (y0, y1, a) => cv.drawRect(CK.LTRBRect(0, y0, W, y1), paint(null, { shader: vgrad(y0, y1, [col(m.sun, 0), col(m.sun, a)]) }));
  const windows = (boxes, chance, size) => {
    for (const [x, y, w] of boxes) for (let wx = x + 12; wx < x + w - 14; wx += size * 3.4) for (let wy = y + 14; wy < G - 6; wy += size * 4) if (r() < chance) cv.drawRect(CK.XYWHRect(wx, wy, size, size * 1.5), paint(col(r() > 0.25 ? '#FFD9A6' : '#FFF1DC', 0.55 + r() * 0.45)));
  };
  (city.ranges ?? []).forEach((pts, k) => {
    // Une crête un peu cassée, pour une vraie montagne.
    const rough = pts.flatMap(([x, y], i) => { const n = pts[i + 1]; if (!n) return [[x, y]]; return [[x, y], ...[0.25, 0.5, 0.75].map((q) => [x + (n[0] - x) * q, y + (n[1] - y) * q + (r() - 0.5) * 26])]; });
    const far = k === 0;
    fill(ridge(rough), far ? m.far : m.mid, far ? m.sky[3] : m.far, G - 400, G + 20);
    if (city.snow && far) { cv.save(); cv.clipPath(path(ridge(rough)), CK.ClipOp.Intersect, true); cv.drawRect(CK.LTRBRect(0, 0, W, G - 200), paint(null, { shader: vgrad(G - 450, G - 210, [col('#FFFFFF', moodName === 'aube' ? 0.85 : 0.45), col('#FFFFFF', 0)]) })); cv.restore(); }
  });
  const a = roofs(city.roof, r, G + 12, 60, 128, 74);
  fill(a.d, m.far, m.sky[3], G - 190, G + 40);
  if (city.back) fill(city.back, m.far, m.mid, G - 280, G + 30);
  haze(G - 160, G + 12, 0.34 * m.sunA);
  if (city.hill) { const p = city.hill; let d = `M${p[0][0]} ${G + 20}L${p[0].join(' ')}`; for (let i = 1; i < p.length; i++) { const [x0, y0] = p[i - 1], [x1, y1] = p[i]; d += `C${(x0 + x1) / 2} ${y0} ${(x0 + x1) / 2} ${y1} ${x1} ${y1}`; } fill(d + `V${G + 20}Z`, m.mid, m.near, G - 190, G + 30);
    for (let i = 0; i < 80; i++) { const x = 120 + r() * 900, y = G - 10 - r() * 110; if (r() < m.lit) cv.drawCircle(x, y, 1.6, paint(col('#FFD9A6', 0.7))); } }
  const b = roofs(city.roof, r, G + 14, 26, 74, 88);
  if (!city.hill) { fill(b.d, m.mid, m.near, G - 110, G + 30); windows(b.boxes, m.lit * 0.5, 3.4); }

  // Le monument : sa masse, ses ouvertures allumées, puis le jour qui accroche ses bords.
  const raw = path(city.mono);
  raw.setFillType(CK.FillType.Winding);
  const mono = CK.Path.MakeFromOp(raw, raw, CK.PathOp.Union); // Une seule silhouette : le trait de lumière ne suit que son contour.
  cv.drawPath(mono, paint(null, { shader: vgrad(G - 420, G, [col(m.mono[0]), col(m.mono[1])]) }));
  if (city.holes) { cv.drawPath(path(city.holes), paint(col('#FFC58F', 0.35), { blur: 7 })); cv.drawPath(path(city.holes), paint(null, { shader: vgrad(G - 300, G, [col('#FFE3C2', 0.95), col('#FFB87E', 0.92)]) })); }
  if (city.lines) cv.drawPath(path(city.lines), paint(col(m.rim, 0.55), { stroke: 1.6 }));
  cv.save(); cv.clipPath(mono, CK.ClipOp.Intersect, true); cv.drawPath(mono, paint(col(m.rim, moodName === 'aube' ? 0.8 : 0.5), { stroke: 3 })); cv.restore();

  const front = roofs(city.roof, r, G + 26, 4, 34, 104);
  if (city.water !== 'sea') { fill(front.d + rect(0, G + 6, W, 20), m.near, m.near, G - 60, G + 30); }
  if (city.palms) for (const x of [90, 210, 350, 880, 1010, 1130]) cv.drawPath(path(palm(x, G + 14, 96 + r() * 34)), paint(col(m.near)));
  if (!city.water) cv.drawRect(CK.LTRBRect(0, G + 20, W, H), paint(null, { shader: vgrad(G + 20, H, [col(m.near), col('#050B26')]) }));
  else {
    if (city.water === 'sea') { cv.drawPath(path(rect(0, G + 8, W, 14)), paint(col(m.near))); }
    const line = G + 20;
    surface.flush();
    const up = surface.makeImageSnapshot([0, 0, W, line]);
    cv.save(); cv.clipRect(CK.LTRBRect(0, line, W, H), CK.ClipOp.Intersect, true);
    cv.translate(0, line * 2 - (line * 2) * 0); cv.scale(1, -1);
    const soft = new CK.Paint(); soft.setImageFilter(CK.ImageFilter.MakeBlur(3, 9, CK.TileMode.Clamp, null));
    cv.drawImage(up, 0, 0, soft); cv.restore();
    cv.drawRect(CK.LTRBRect(0, line, W, H), paint(null, { shader: vgrad(line, H, [col('#0A1C58', 0.28), col('#050B26', 0.9)]) }));
    for (let i = 0; i < 170; i++) { const y = line + 4 + r() ** 1.6 * 300, w = 14 + (y - line) * 0.5 * r() + 14, x = C + (r() - 0.5) * (r() < 0.6 ? 380 : 1300); cv.drawPath(path(`M${x} ${y}h${w}`), paint(col(m.rim, 0.05 + 0.3 * r()), { stroke: 1.4 })); }
    if (city.bridge) { const n = city.bridge, span = W / n; const d = bridge(n, G + 16, span, 13); cv.drawPath(path(d), paint(null, { shader: vgrad(G + 10, G + 90, [col(m.mid), col(m.near)]) })); cv.drawPath(path(`M0 ${G + 16}H${W}`), paint(col(m.rim, 0.7), { stroke: 1.6 })); for (let i = 0; i <= n * 2; i++) { cv.drawCircle(i * span / 2, G + 6, 9, paint(col('#FFC58F', 0.5), { blur: 5 })); cv.drawCircle(i * span / 2, G + 6, 2.4, paint(col('#FFEBD2'))); } }
    if (city.boats) for (let i = 0; i < 9; i++) { const x = 70 + i * 132 + r() * 50, h = 60 + r() * 60, y = G + 46 + r() * 18; cv.drawPath(path(`M${x - 24} ${y}h48l-8 11h-32Z` + rect(x - 1, y - h, 2, h) + `M${x + 3} ${y - h + 6}L${x + 22} ${y - 6}H${x + 3}Z`), paint(col(m.near, 0.95))); }
  }
  // Grain : évite les bandes dans les dégradés.
  const noise = paint(null, { shader: CK.Shader.MakeFractalNoise(0.9, 0.9, 2, 4, 0, 0) }); noise.setAlphaf(0.035); noise.setBlendMode(CK.BlendMode.Overlay); cv.drawPaint(noise);
  surface.flush();
  writeFileSync(`${out}/${id}-${moodName}.png`, surface.makeImageSnapshot().encodeToBytes());
  surface.delete();
}
for (const id of only.length ? only : Object.keys(CITIES)) for (const mood of Object.keys(MOODS)) draw(id, mood);
