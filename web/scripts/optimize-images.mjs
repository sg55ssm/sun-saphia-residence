// Convert source renders/plans to web-optimized WebP. Usage: node scripts/optimize-images.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

sharp.cache(false);
// Filenames from the zip may be NFD-normalized; resolve by NFC comparison.
const ROOT = path.resolve('../source');
const all = fs.readdirSync(ROOT, { recursive: true }).map(String);
const find = (rel) => {
  const norm = (s) => s.normalize('NFC').split(path.sep).join('/').replace(/ +/g, ' ');
  const want = norm(rel);
  const hit = all.find((f) => norm(f).endsWith(want));
  if (!hit) throw new Error('missing ' + rel);
  return path.join(ROOT, hit);
};
const OUT = path.resolve('public/assets');
const map = {
  'LAYOUT CĂN/STU   A.jpg': 'units/studio-a',
  'LAYOUT CĂN/1BR+.jpg': 'units/1br-plus',
  'LAYOUT CĂN/2BR   A.jpg': 'units/2br-a',
  'LAYOUT CĂN/2BR   B.jpg': 'units/2br-b',
  'LAYOUT CĂN/2BR   C.jpg': 'units/2br-c',
  'LAYOUT TẦNG/Tầng 2.jpg': 'floors/t2',
  'LAYOUT TẦNG/Tầng 3.jpg': 'floors/t3',
  'LAYOUT TẦNG/Tầng 3A-28.jpg': 'floors/t3a-28',
  'LAYOUT TẦNG/Tầng 29.jpg': 'floors/t29',
  'LAYOUT TẦNG/Tầng 30.jpg': 'floors/t30',
  'TMB/SP T1.jpg': 'site/t1',
  'TMB/SP T2.jpg': 'site/t2',
  'TMB/SP T3.jpg': 'site/t3',
  'TMB/SP T30.jpg': 'site/t30',
  'TMB/SP T5-17 19-27. 2.5D PA2.jpg': 'site/typical-25d',
};
for (const [src, dst] of Object.entries(map)) {
  const out = path.join(OUT, dst + '.webp');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  const img = sharp(find(src), { limitInputPixels: false });
  const meta = await img.metadata();
  await img.resize({ width: 2400, height: 2400, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 }).toFile(out);
  await sharp(find(src), { limitInputPixels: false })
    .resize({ width: 480, height: 480, fit: 'inside' }).webp({ quality: 70 })
    .toFile(path.join(OUT, dst + '-thumb.webp'));
  console.log(dst, meta.width + 'x' + meta.height);
}

// High-res ground texture for the 3D site (2.5D master plan).
await sharp(find('TMB/SP T5-17 19-27. 2.5D PA2.jpg'), { limitInputPixels: false })
  .resize({ width: 4096 }).webp({ quality: 80 }).toFile(path.join(OUT, 'site/ground-4k.webp'));
