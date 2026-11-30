// Chuyển ảnh phối cảnh trong "../4. Phối cảnh" sang WebP nhiều kích thước + manifest.
// Usage (trong web/): node scripts/optimize-renders.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

sharp.cache(false);
sharp.concurrency(2);

const ROOT = path.resolve('../4. Phối cảnh');
const OUT = path.resolve('public/assets/renders');
const MANIFEST = path.resolve('src/data/renders.json');
const SIZES = [640, 1600, 2560];
fs.mkdirSync(OUT, { recursive: true });

const slug = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

function categorize(rel) {
  const p = rel.normalize('NFC').split(path.sep).join('/');
  const name = path.basename(p).replace(/\.(jpe?g|png)$/i, '');
  if (/^Tang \d+/i.test(name)) return { cat: 'view', group: 'Tầm nhìn từ căn hộ' };
  if (p.includes('STUDIO')) return { cat: 'interior', group: 'Căn Studio' };
  if (p.includes('1 PHÒNG NGỦ')) return { cat: 'interior', group: 'Căn 1 phòng ngủ' };
  if (p.includes('2 PHÒNG NGỦ')) return { cat: 'interior', group: 'Căn 2 phòng ngủ' };
  if (p.startsWith('Sảnh/')) return { cat: 'lobby', group: 'Sảnh, hành lang, thang máy' };
  if (p.includes('GYM')) return { cat: 'amenity', group: 'Gym' };
  if (p.includes('YOGA/')) return { cat: 'amenity', group: 'Yoga' };
  if (p.includes('KID')) return { cat: 'amenity', group: 'Kid club' };
  if (p.includes('POOL')) return { cat: 'amenity', group: 'Bể bơi & locker' };
  return { cat: 'exterior', group: 'Ngoại thất' };
}

const files = fs
  .readdirSync(ROOT, { recursive: true })
  .map(String)
  .filter((f) => /\.(jpe?g|png)$/i.test(f))
  .sort((a, b) => a.localeCompare(b, 'vi', { numeric: true }));

const prev = fs.existsSync(MANIFEST) ? JSON.parse(fs.readFileSync(MANIFEST, 'utf8')) : [];
const out = [];
for (const rel of files) {
  const src = path.join(ROOT, rel);
  const { cat, group } = categorize(rel);
  const base = path.basename(rel).replace(/\.(jpe?g|png)$/i, '');
  const id = slug(`${group}-${base}`);
  const old = prev.find((r) => r.id === id);
  const done = SIZES.every((w) => fs.existsSync(path.join(OUT, `${id}-${w}.webp`)));
  if (old && done) {
    out.push(old);
    continue;
  }
  const meta = await sharp(src, { limitInputPixels: false }).metadata();
  for (const w of SIZES) {
    await sharp(src, { limitInputPixels: false })
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: w <= 640 ? 70 : 80, effort: 5 })
      .toFile(path.join(OUT, `${id}-${w}.webp`));
  }
  // 24px placeholder, inlined as data URL (blur-up while the real image loads)
  const tiny = await sharp(src, { limitInputPixels: false }).resize({ width: 24 }).webp({ quality: 40 }).toBuffer();
  out.push({
    id,
    cat,
    group,
    title: old?.title ?? base,
    w: meta.width,
    h: meta.height,
    blur: `data:image/webp;base64,${tiny.toString('base64')}`,
  });
  console.log('✓', id, `${meta.width}x${meta.height}`);
}

fs.writeFileSync(MANIFEST, JSON.stringify(out, null, 1));
console.log(out.length, 'renders →', MANIFEST);
