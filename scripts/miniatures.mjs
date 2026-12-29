#!/usr/bin/env node
// Les miniatures des guides, reprises du site : `node scripts/miniatures.mjs`
// Le titre de l'image d'origine est coupé (illisible en petit, seulement en français) : l'app l'écrit elle-même.
// Source : SITE_DIR (défaut ~/Developer/dalili-next), champ `thumbnail` de chaque guide. Demande `cwebp`.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const SITE = process.env.SITE_DIR ?? path.join(os.homedir(), 'Developer', 'dalili-next');
const OUT = path.join(process.cwd(), 'assets', 'guides');
const RATIO = 560 / 500;
// Cadre [gauche, largeur] dans une image ramenée à 1200 × 675. Par défaut la partie droite, sans titre.
const DEFAULT = [700, 500];
// Ceux où il restait un bout de titre ou un montant, qui vieillirait dans l'image.
const FRAMES = {
  budget: [560, 340], 'visa-etudiant-france-tunisie-2026': [730, 318], caf: [862, 338], 'cvec-2026-2027-montant-paiement-exoneration': [628, 270],
  'bourse-complete-partielle-etudier-france-etudiant-etranger': [728, 472], 'bourses-etudiants-libanais-france-2026': [790, 410],
  'bourses-etudiants-senegalais-france-2026': [748, 452], 'calendrier-tcf-maroc': [784, 416], 'campusfrance-tunisie-guide-complet-2026': [738, 462],
  'reconnaitre-diplome-libanais-france': [746, 454], 'securite-sociale-css-etudiant-etranger': [730, 470], 'securite-sociale': [778, 422],
  'systeme-universitaire': [732, 468], 'villes-etudiantes-moins-cheres-france-2026': [730, 470], 'visa-tout-savoir': [748, 452], 'visale-refuse': [756, 444],
};

const dir = path.join(SITE, 'content', 'blog');
const covers = {};
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.mdx')).sort()) {
  const thumb = fs.readFileSync(path.join(dir, f), 'utf8').match(/^thumbnail:\s*"?([^"\n]+)/m)?.[1]?.trim();
  if (thumb && fs.existsSync(path.join(SITE, 'public', thumb))) covers[f.slice(0, -4)] = thumb;
}
if (!Object.keys(covers).length) throw new Error(`Aucune miniature trouvée dans ${dir}`);

fs.mkdirSync(OUT, { recursive: true });
let bytes = 0;
for (const thumb of new Set(Object.values(covers))) {
  const src = path.join(SITE, 'public', thumb);
  const name = path.basename(thumb, '.webp');
  const [W, H] = execFileSync('webpinfo', ['-summary', src]).toString().match(/Width: (\d+)[\s\S]*?Height: (\d+)/).slice(1).map(Number);
  const k = Math.min(W / 1200, H / 675);
  const [x, w] = FRAMES[name] ?? DEFAULT;
  const crop = [(W - 1200 * k) / 2 + x * k, (H - 675 * k) / 2, w * k, w * RATIO * k].map(Math.floor);
  const out = path.join(OUT, `${name}.webp`);
  execFileSync('cwebp', ['-quiet', '-q', '78', '-crop', ...crop.map(String), '-resize', '480', '0', src, '-o', out]);
  bytes += fs.statSync(out).size;
}
const lines = Object.entries(covers).map(([slug, t]) => `  '${slug}': require('@/assets/guides/${path.basename(t)}'),`);
fs.writeFileSync(
  path.join(process.cwd(), 'src', 'features', 'guides', 'covers.ts'),
  `// Fichier généré par \`node scripts/miniatures.mjs\` : ne pas modifier à la main.\n/** L'image de chaque guide, reprise du site et embarquée (elle marche hors ligne). Un guide plus récent n'en a pas encore. */\nconst COVERS: Record<string, number> = {\n${lines.join('\n')}\n};\n\nexport const coverOf = (slug: string): number | undefined => COVERS[slug];\n`,
);
console.log(`${lines.length} guides, ${Math.round(bytes / 1024)} Ko`);
