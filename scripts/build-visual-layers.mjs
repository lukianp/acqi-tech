/**
 * Step 02 (sharp): Splits Nano Banana 3 master renders into transparent parallax PNG/WebP layers,
 * optimizes every product screenshot to crisp WebP for <1.1s LCP, and composites a fresh 1200x630 OG image
 * featuring the official ACQI bird logo.
 */
import sharp from 'sharp';
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = 'D:/worktrees/acqi-tech/preview-upgrade';
const ART =
  'C:/Users/lukia/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/8bf07adb-149a-49bd-a23d-5159529bc1e0';

const HERO_SRC = path.join(ART, 'hero_optical_architecture_1796909373594.jpg');
const BOUNDARY_SRC = path.join(ART, 'sovereign_boundary_stack_1796909397939.jpg');
const PROVENANCE_SRC = path.join(ART, 'provenance_lens_editorial_1796909381129.jpg');

const LAYERS_DIR = path.join(ROOT, 'public/images/layers');
const EDITORIAL_DIR = path.join(ROOT, 'public/images/editorial');
const PRODUCTS_DIR = path.join(ROOT, 'public/images/products');
await fs.mkdir(LAYERS_DIR, { recursive: true });
await fs.mkdir(EDITORIAL_DIR, { recursive: true });

/**
 * Keys out deep midnight-navy background smoothly into alpha transparency,
 * optionally applying a horizontal or vertical soft feather mask so adjacent
 * architectural strata can separate cleanly into parallax layers.
 */
async function keyAndMask(srcPath, { width = 1600, low = 14, high = 52, regionMask = null } = {}) {
  const { data, info } = await sharp(srcPath)
    .resize({ width, withoutEnlargement: true })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const bgR = data[0];
  const bgG = data[1];
  const bgB = data[2];
  const out = Buffer.alloc(data.length);

  for (let y = 0; y < info.height; y++) {
    const yn = y / info.height;
    for (let x = 0; x < info.width; x++) {
      const xn = x / info.width;
      const i = (y * info.width + x) * 4;
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
      let alpha = 0;
      if (dist >= high) alpha = 1;
      else if (dist > low) alpha = (dist - low) / (high - low);

      if (regionMask) {
        alpha *= regionMask(xn, yn, r, g, b);
      }

      const aByte = Math.round(Math.max(0, Math.min(1, alpha)) * 255);
      out[i] = r;
      out[i + 1] = g;
      out[i + 2] = b;
      out[i + 3] = aByte;
    }
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

// 1. HERO 6-LAYER TRANSPARENT PARALLAX ASSEMBLY
console.log('Building 6-layer Hero parallax stack...');
// Layer 0 / fallback poster (ultra-fast WebP < 65KB for sub-1.1s LCP!)
await sharp(HERO_SRC)
  .resize({ width: 1600 })
  .webp({ quality: 84 })
  .toFile(path.join(LAYERS_DIR, 'hero-master.webp'));

await sharp(HERO_SRC)
  .resize({ width: 1400 })
  .jpeg({ quality: 84, mozjpeg: true })
  .toFile(path.join(ROOT, 'public/images/hero-carrier.jpg'));

// Layer 1: Atmospheric optical-navy studio base (softened depth backdrop)
await sharp(HERO_SRC)
  .resize({ width: 1400 })
  .blur(18)
  .modulate({ brightness: 0.62, saturation: 1.1 })
  .webp({ quality: 75 })
  .toFile(path.join(LAYERS_DIR, 'hero-l1-atmosphere.webp'));

// Layer 2: Precision optical architectural blueprint grid (transparent SVG -> PNG/WebP)
const gridSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <pattern id="g" width="80" height="80" patternUnits="userSpaceOnUse">
      <path d="M 80 0 L 0 0 0 80" fill="none" stroke="#67e8f9" stroke-opacity="0.08" stroke-width="1"/>
    </pattern>
    <radialGradient id="maskG" cx="62%" cy="48%" r="55%">
      <stop offset="0%" stop-color="#fff" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <mask id="m"><rect width="1600" height="900" fill="url(#maskG)"/></mask>
  </defs>
  <g mask="url(#m)">
    <rect width="1600" height="900" fill="url(#g)"/>
    <line x1="0" y1="450" x2="1600" y2="450" stroke="#38bdf8" stroke-opacity="0.14" stroke-dasharray="6 10"/>
    <line x1="1040" y1="0" x2="1040" y2="900" stroke="#38bdf8" stroke-opacity="0.12" stroke-dasharray="4 10"/>
    <circle cx="1040" cy="450" r="180" fill="none" stroke="#38bdf8" stroke-opacity="0.14" stroke-width="1"/>
    <circle cx="1040" cy="450" r="310" fill="none" stroke="#67e8f9" stroke-opacity="0.07" stroke-width="1"/>
  </g>
</svg>`);
await sharp(gridSvg).webp({ quality: 90 }).toFile(path.join(LAYERS_DIR, 'hero-l2-grid.webp'));

// Layer 3: Left Estate Monolith Cluster (transparent cutout: xn in 0.34..0.72)
await (
  await keyAndMask(HERO_SRC, {
    width: 1600,
    low: 14,
    high: 48,
    regionMask: (xn) => smoothstep(0.32, 0.38, xn) * (1 - smoothstep(0.67, 0.72, xn)),
  })
)
  .webp({ quality: 88 })
  .toFile(path.join(LAYERS_DIR, 'hero-l3-left-monolith.webp'));

// Layer 4: Luminous Optical-Cyan Bridge + Warm Amber Calibration Seam (pure light conduit isolation)
await (
  await keyAndMask(HERO_SRC, {
    width: 1600,
    low: 20,
    high: 60,
    regionMask: (xn, yn, r, g, b) => {
      const inZone = smoothstep(0.50, 0.56, xn) * (1 - smoothstep(0.84, 0.90, xn)) * smoothstep(0.35, 0.44, yn) * (1 - smoothstep(0.64, 0.72, yn));
      const cyanGlow = Math.max(0, (b - r * 0.75) / 140) + Math.max(0, (g - r * 0.85) / 150);
      const amberGlow = r > 150 && g > 110 && b < 130 ? 1 : 0;
      const bright = (r + g + b) / 765 > 0.52 ? 0.85 : 0;
      return inZone * Math.min(1, cyanGlow + amberGlow + bright);
    },
  })
)
  .webp({ quality: 90 })
  .toFile(path.join(LAYERS_DIR, 'hero-l4-optical-bridge.webp'));

// Layer 5: Right Destination Monolith Cluster (transparent cutout: xn in 0.69..1.0)
await (
  await keyAndMask(HERO_SRC, {
    width: 1600,
    low: 14,
    high: 48,
    regionMask: (xn) => smoothstep(0.67, 0.73, xn),
  })
)
  .webp({ quality: 88 })
  .toFile(path.join(LAYERS_DIR, 'hero-l5-right-monolith.webp'));

// Layer 6: Foreground subtle specular optical light sweep (transparent overlay)
const lightSweepSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="900" viewBox="0 0 1600 900">
  <defs>
    <radialGradient id="s1" cx="72%" cy="32%" r="36%">
      <stop offset="0%" stop-color="#67e8f9" stop-opacity="0.18"/>
      <stop offset="55%" stop-color="#38bdf8" stop-opacity="0.05"/>
      <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="s2" cx="18%" cy="84%" r="32%">
      <stop offset="0%" stop-color="#c1121f" stop-opacity="0.09"/>
      <stop offset="100%" stop-color="#c1121f" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#s1)"/>
  <rect width="1600" height="900" fill="url(#s2)"/>
</svg>`);
await sharp(lightSweepSvg).webp({ quality: 88 }).toFile(path.join(LAYERS_DIR, 'hero-l6-specular.webp'));

// 2. SOVEREIGN BOUNDARY 4-PLATE STACKABLE TRANSPARENT LAYERS
console.log('Building 4-plate Sovereign Boundary stack...');
await sharp(BOUNDARY_SRC)
  .resize({ width: 1400 })
  .webp({ quality: 86 })
  .toFile(path.join(LAYERS_DIR, 'boundary-master.webp'));

// Split the 4 vertically stacked isometric titanium-glass frames cleanly along their natural Y bands
const plateBands = [
  { name: 'boundary-plate-1.webp', y0: 0.08, y1: 0.44 },
  { name: 'boundary-plate-2.webp', y0: 0.34, y1: 0.59 },
  { name: 'boundary-plate-3.webp', y0: 0.49, y1: 0.74 },
  { name: 'boundary-plate-4.webp', y0: 0.64, y1: 0.94 },
];
for (const band of plateBands) {
  await (
    await keyAndMask(BOUNDARY_SRC, {
      width: 1200,
      low: 12,
      high: 40,
      regionMask: (_xn, yn) =>
        smoothstep(band.y0, band.y0 + 0.04, yn) * (1 - smoothstep(band.y1 - 0.04, band.y1, yn)),
    })
  )
    .webp({ quality: 88 })
    .toFile(path.join(LAYERS_DIR, band.name));
}

// 3. PROVENANCE EDITORIAL MASTER
console.log('Optimizing Provenance Editorial master...');
await sharp(PROVENANCE_SRC)
  .resize({ width: 1440 })
  .webp({ quality: 85 })
  .toFile(path.join(EDITORIAL_DIR, 'provenance-lens.webp'));

// 4. OPTIMIZE PRODUCT SCREENSHOTS TO FAST WEBP (massive LCP + page-weight win!)
console.log('Converting product screenshots to crisp WebP...');
for (const name of ['workspace-overview', 'discovery', 'governance', 'health']) {
  const pngPath = path.join(PRODUCTS_DIR, `${name}.png`);
  try {
    await fs.stat(pngPath);
    await sharp(pngPath)
      .resize({ width: 1440, withoutEnlargement: true })
      .webp({ quality: 86 })
      .toFile(path.join(PRODUCTS_DIR, `${name}.webp`));
  } catch {}
}

// 5. COMPOSITE FRESH 1200x630 OG IMAGE WITH NANO BANANA HERO + OFFICIAL ACQI BIRD LOGO
console.log('Compositing 1200x630 OG image with official ACQI bird logo...');
const ogLogo = await sharp(path.join(ROOT, 'public/images/brand/acqi-logo-full-dark.png'))
  .resize({ height: 96 })
  .png()
  .toBuffer();

const ogTextSvg = Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <defs>
    <linearGradient id="scrim" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#060d1a" stop-opacity="0.94"/>
      <stop offset="56%" stop-color="#060d1a" stop-opacity="0.78"/>
      <stop offset="100%" stop-color="#060d1a" stop-opacity="0.18"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#scrim)"/>
  <text x="84" y="295" fill="#67e8f9" font-family="Consolas, monospace" font-size="18" letter-spacing="4">INSTALLED SOFTWARE · ON YOUR INFRASTRUCTURE</text>
  <text x="84" y="365" fill="#ffffff" font-family="Georgia, serif" font-size="56">Understand the business</text>
  <text x="84" y="432" fill="#ffffff" font-family="Georgia, serif" font-size="56">you are acquiring.</text>
  <text x="84" y="505" fill="#b2bfd4" font-family="Segoe UI, sans-serif" font-size="24">Read-only discovery, estate consolidation and Day-1 readiness.</text>
  <text x="84" y="572" fill="#7d8da8" font-family="Consolas, monospace" font-size="18" letter-spacing="3">ACQI.TECH · OPERATIONS@ACQI.AI</text>
</svg>`);

await sharp(HERO_SRC)
  .resize(1200, 630, { fit: 'cover' })
  .composite([
    { input: ogTextSvg, top: 0, left: 0 },
    { input: ogLogo, top: 72, left: 82 },
  ])
  .png({ compressionLevel: 9 })
  .toFile(path.join(ROOT, 'public/og-image.png'));

// Print exact file sizes
for (const dir of [LAYERS_DIR, EDITORIAL_DIR, PRODUCTS_DIR]) {
  const files = await fs.readdir(dir);
  for (const f of files.filter((x) => x.endsWith('.webp'))) {
    const st = await fs.stat(path.join(dir, f));
    console.log(`ASSET ${path.relative(ROOT, path.join(dir, f))}: ${(st.size / 1024).toFixed(1)} KB`);
  }
}
