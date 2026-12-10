/**
 * Extracts crisp, halo-free transparent PNG/WebP variants of the official ACQI bird logo
 * directly from D:\Scripts\UserMandA-1\guiv2\assets\installer\logo.png (1024x1536) and
 * guiv2\assets\icons\icon.png (square bird emblem).
 *
 * Background in source is solid deep navy (~#162230). We measure the corner colour,
 * compute per-pixel distance in RGB space, apply a smooth anti-aliased alpha ramp,
 * trim tightly, and export:
 *   - public/images/brand/acqi-logo-full-dark.webp & .png   (white/silver bird + 'acqi' wordmark for dark headers/hero/preview)
 *   - public/images/brand/acqi-logo-full-light.webp & .png  (deep optical-navy #0b1628 bird + 'acqi' for light surfaces)
 *   - public/images/brand/acqi-bird-mark-dark.webp & .png   (bird + icons emblem only, dark bg)
 *   - public/images/brand/acqi-bird-mark-light.webp & .png  (bird + icons emblem only, light bg)
 *   - public/favicon.png (64x64) & public/apple-touch-icon.png (180x180)
 *   - public/favicon.svg (clean dark rounded plate embedding the crisp base64 PNG bird mark, zero "A" monogram!)
 */
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = 'D:/worktrees/acqi-tech/preview-upgrade';
const SRC_LOGO = 'D:/Scripts/UserMandA-1/guiv2/assets/installer/logo.png';
const SRC_ICON = 'D:/Scripts/UserMandA-1/guiv2/assets/icons/icon.png';
const OUT_DIR = path.join(ROOT, 'public/images/brand');

await fs.mkdir(OUT_DIR, { recursive: true });

async function extractTransparent(srcPath, { invertToNavy = false, cropBox = null } = {}) {
  let pipeline = sharp(srcPath).ensureAlpha();
  if (cropBox) pipeline = pipeline.extract(cropBox);
  const { data, info } = await pipeline.raw().toBuffer({ resolveWithObject: true });

  // Sample background from top-left pixel
  const bgR = data[0];
  const bgG = data[1];
  const bgB = data[2];

  const out = Buffer.alloc(data.length);
  const lowThresh = 22;
  const highThresh = 92;

  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const dr = r - bgR;
    const dg = g - bgG;
    const db = b - bgB;
    const dist = Math.sqrt(dr * dr + dg * dg + db * db);

    let alpha = 0;
    if (dist <= lowThresh) {
      alpha = 0;
    } else if (dist >= highThresh) {
      alpha = 255;
    } else {
      const t = (dist - lowThresh) / (highThresh - lowThresh);
      alpha = Math.round(Math.pow(t, 0.92) * 255);
    }

    // Remove dark-navy edge fringe via straight-alpha unpremultiply
    if (alpha > 0) {
      const aNorm = alpha / 255;
      let fr = Math.min(255, Math.max(0, Math.round((r - bgR * (1 - aNorm)) / aNorm)));
      let fg = Math.min(255, Math.max(0, Math.round((g - bgG * (1 - aNorm)) / aNorm)));
      let fb = Math.min(255, Math.max(0, Math.round((b - bgB * (1 - aNorm)) / aNorm)));

      if (invertToNavy) {
        // Map light silver/white bird shading into crisp optical-navy (#0c182c -> #2a4365)
        const lum = (0.299 * fr + 0.587 * fg + 0.114 * fb) / 255;
        // Bright white becomes deepest ink #0b1628; subtle shaded wing grey becomes slate #304769
        const shade = 1 - lum; // 0 for pure white, higher for shaded wing
        fr = Math.round(11 + shade * 68);
        fg = Math.round(22 + shade * 84);
        fb = Math.round(40 + shade * 112);
      }

      out[i] = fr;
      out[i + 1] = fg;
      out[i + 2] = fb;
      out[i + 3] = alpha;
    } else {
      out[i] = 0;
      out[i + 1] = 0;
      out[i + 2] = 0;
      out[i + 3] = 0;
    }
  }

  return sharp(out, {
    raw: { width: info.width, height: info.height, channels: 4 },
  }).trim({ threshold: 10 });
}

const meta = await sharp(SRC_LOGO).metadata();
console.log('SRC_LOGO:', meta.width, 'x', meta.height);

// 1. Full horizontal lockup (bird + 'acqi' wordmark) - dark & light bg variants
const fullDarkBuf = await (await extractTransparent(SRC_LOGO, { invertToNavy: false }))
  .resize({ height: 220, withoutEnlargement: true })
  .png()
  .toBuffer();

await sharp(fullDarkBuf).png({ compressionLevel: 9 }).toFile(path.join(OUT_DIR, 'acqi-logo-full-dark.png'));
await sharp(fullDarkBuf).webp({ quality: 95, lossless: false }).toFile(path.join(OUT_DIR, 'acqi-logo-full-dark.webp'));

const fullLightBuf = await (await extractTransparent(SRC_LOGO, { invertToNavy: true }))
  .resize({ height: 220, withoutEnlargement: true })
  .png()
  .toBuffer();

await sharp(fullLightBuf).png({ compressionLevel: 9 }).toFile(path.join(OUT_DIR, 'acqi-logo-full-light.png'));
await sharp(fullLightBuf).webp({ quality: 95, lossless: false }).toFile(path.join(OUT_DIR, 'acqi-logo-full-light.webp'));

// 2. Bird + icons emblem only: mask out ONLY the lower-right 'acqi' wordmark region (x >= 52%, y >= 55%)
// so the soaring bird's head and beak (upper-right) remain 100% intact with zero clipping!
async function isolateBirdEmblem(fullPngBuf) {
  const { data, info } = await sharp(fullPngBuf).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  const cutX = Math.floor(info.width * 0.55);
  const cutY = Math.floor(info.height * 0.60);
  for (let y = cutY; y < info.height; y++) {
    for (let x = cutX; x < info.width; x++) {
      const idx = (y * info.width + x) * 4;
      out[idx] = 0;
      out[idx + 1] = 0;
      out[idx + 2] = 0;
      out[idx + 3] = 0;
    }
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .trim({ threshold: 10 })
    .png()
    .toBuffer();
}

const birdDarkBuf = await isolateBirdEmblem(fullDarkBuf);
await sharp(birdDarkBuf).png({ compressionLevel: 9 }).toFile(path.join(OUT_DIR, 'acqi-bird-mark-dark.png'));
await sharp(birdDarkBuf).webp({ quality: 95 }).toFile(path.join(OUT_DIR, 'acqi-bird-mark-dark.webp'));

const birdLightBuf = await isolateBirdEmblem(fullLightBuf);
await sharp(birdLightBuf).png({ compressionLevel: 9 }).toFile(path.join(OUT_DIR, 'acqi-bird-mark-light.png'));
await sharp(birdLightBuf).webp({ quality: 95 }).toFile(path.join(OUT_DIR, 'acqi-bird-mark-light.webp'));

// 3. Crisp square favicon & apple-touch-icon using real ACQI bird on rounded #071019 plate
const plateSvg = (size) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0e1e36"/><stop offset="100%" stop-color="#060d1a"/></linearGradient></defs>` +
      `<rect width="${size}" height="${size}" rx="${Math.round(size * 0.22)}" fill="url(#g)"/>` +
      `<rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="${Math.round(size * 0.21)}" fill="none" stroke="#38bdf8" stroke-opacity="0.35" stroke-width="${Math.max(1, Math.round(size * 0.02))}"/>` +
      `</svg>`
  );

for (const [name, size] of [
  ['favicon.png', 64],
  ['apple-touch-icon.png', 180],
]) {
  const inset = Math.round(size * 0.78);
  const birdResized = await sharp(birdDarkBuf)
    .resize({ width: inset, height: inset, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  await sharp(plateSvg(size))
    .composite([{ input: birdResized, gravity: 'centre' }])
    .png({ compressionLevel: 9 })
    .toFile(path.join(ROOT, 'public', name));
}

// 4. SVG favicon embedding the crisp 64x64 real ACQI bird PNG (replaces old 'A' monogram completely!)
const fav64B64 = (await fs.readFile(path.join(ROOT, 'public/favicon.png'))).toString('base64');
const favSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" role="img" aria-label="ACQI"><image href="data:image/png;base64,${fav64B64}" width="64" height="64"/></svg>\n`;
await fs.writeFile(path.join(ROOT, 'public/favicon.svg'), favSvg, 'utf8');

// 5. Copy official animated ACQI bird logo video too
await fs.copyFile('D:/Scripts/UserMandA-1/guiv2/assets/acqi-logo-animate.mp4', path.join(ROOT, 'public/videos/acqi-logo-animate.mp4'));

const outFiles = await fs.readdir(OUT_DIR);
console.log('BRAND_ASSETS_CREATED:', outFiles.join(', '));
