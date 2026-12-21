/**
 * Fabrique les deux textures de la vraie Terre (images NASA, domaine public, service GIBS) :
 *  - earth-day.webp   : la Terre de jour (Blue Marble, relief et fonds marins) ;
 *  - earth-maps.webp  : R = lumières des villes (Black Marble), V = nuages (NOAA-20, 22/09/2026), B = océan.
 * Usage : node terre.cjs <dossier avec jour.jpg, nuit.jpg, ciel.jpg> <land.png> <dossier de sortie>   (ffmpeg et cwebp requis)
 */
const { execFileSync } = require('node:child_process');
const { readFileSync, writeFileSync } = require('node:fs');
const path = require('node:path');
const { PNG } = require('pngjs');
const [, , src, land, out] = process.argv;
const W = 2048, H = 1024;
const load = (file, name) => {
  const png = path.join(src, `_${name}.png`);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-vf', `scale=${W}:${H}:flags=lanczos`, png]);
  return PNG.sync.read(readFileSync(png)).data;
};
const night = load(path.join(src, 'nuit.jpg'), 'nuit');
const sky = load(path.join(src, 'ciel.jpg'), 'ciel');
const mask = load(land, 'land');
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const img = new PNG({ width: W, height: H });
for (let i = 0; i < W * H; i++) {
  const k = i * 4;
  const lat = 90 - ((Math.floor(i / W) + 0.5) / H) * 180;
  // Le satellite ne voit pas les pôles : les nuages s'effacent avant.
  const pole = 1 - smooth(58, 72, Math.abs(lat));
  const white = Math.min(sky[k], sky[k + 1], sky[k + 2]) / 255;
  img.data[k] = 255 * smooth(0.3, 0.95, night[k] / 255);
  img.data[k + 1] = 255 * smooth(0.4, 0.92, white) * pole;
  img.data[k + 2] = 255 - mask[k];
  img.data[k + 3] = 255;
}
const maps = path.join(src, '_maps.png');
writeFileSync(maps, PNG.sync.write(img));
execFileSync('cwebp', ['-quiet', '-q', '82', '-sharp_yuv', maps, '-o', path.join(out, 'earth-maps.webp')]);
execFileSync('cwebp', ['-quiet', '-q', '84', '-sharp_yuv', '-resize', '3072', '1536', path.join(src, 'jour.jpg'), '-o', path.join(out, 'earth-day.webp')]);
