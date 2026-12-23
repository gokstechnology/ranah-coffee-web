// Memotong logo krem dari latar merah -> PNG transparan.
// Pakai: npm run logo  (sumber: public/assets/logo-source.png)
// Kalau nanti ada logo PNG transparan asli, cukup simpan sebagai
// public/assets/logo-cream.png dan script ini tidak perlu dijalankan.
import sharp from 'sharp';

const SRC = 'public/assets/logo-source.png';
const OUT = 'public/assets/logo-cream.png';
const CREAM = [255, 246, 214];

const { data, info } = await sharp(SRC).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const out = Buffer.alloc(info.width * info.height * 4);

// Latar merah punya kanal hijau ~18, logo krem ~245.
// Kanal hijau dipakai sebagai alpha supaya tepi huruf tetap halus.
const LO = 40, HI = 225;
for (let i = 0; i < info.width * info.height; i++) {
  const g = data[i * 4 + 1];
  const a = Math.max(0, Math.min(1, (g - LO) / (HI - LO)));
  out[i * 4] = CREAM[0];
  out[i * 4 + 1] = CREAM[1];
  out[i * 4 + 2] = CREAM[2];
  out[i * 4 + 3] = Math.round(a * 255);
}

await sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
  .trim({ threshold: 1 })
  .png()
  .toFile(OUT);

const meta = await sharp(OUT).metadata();
console.log(`OK -> ${OUT} (${meta.width}x${meta.height})`);
