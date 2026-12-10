/**
 * Step 05: Playwright + Production-CSP Visual QA & LCP Measurement Harness.
 * Serves dist/ with the exact staticwebapp.config.json CSP headers plus the live
 * api/preview-login HTML renderer, scrolls through every chapter triggering GSAP ScrollTrigger,
 * measures real LCP, checks for broken images / overflow / console & CSP errors, and
 * captures 8 high-resolution PNGs for Vision scoring.
 */
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require('D:/Scripts/UserMandA-1/guiv2/node_modules/playwright');
const previewLoginFn = require('D:/worktrees/acqi-tech/preview-upgrade/api/preview-login/index.js');

const ROOT = 'D:/worktrees/acqi-tech/preview-upgrade';
const DIST = path.join(ROOT, 'dist');
const LOOP = process.argv[2] || '1';
const OUT_DIR = path.join(
  'C:/Users/lukia/.t3/userdata/providers/antigravity/ac0a3dfd6dddb20962cecff6ee5fe65e19d3923be20e52c5ab52ff877f7e4c32/antigravity-acp/brain/8bf07adb-149a-49bd-a23d-5159529bc1e0/scratch',
  `acqi-tech-vision-loop-${LOOP}`
);
await fs.mkdir(OUT_DIR, { recursive: true });

const swaConfig = JSON.parse(await fs.readFile(path.join(ROOT, 'staticwebapp.config.json'), 'utf8'));
const GLOBAL_HEADERS = swaConfig.globalHeaders || {};

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
};

const server = http.createServer(async (req, res) => {
  const urlPath = new URL(req.url, 'http://127.0.0.1').pathname;
  if (urlPath === '/preview-login') {
    const ctx = { log: () => {}, res: null };
    await previewLoginFn(ctx, { method: 'GET', headers: {}, query: {} });
    res.writeHead(ctx.res.status || 200, { ...GLOBAL_HEADERS, ...(ctx.res.headers || {}) });
    res.end(ctx.res.body || '');
    return;
  }

  let filePath = path.join(DIST, urlPath === '/' ? 'index.html' : urlPath);
  try {
    const st = await fs.stat(filePath);
    if (st.isDirectory()) filePath = path.join(filePath, 'index.html');
  } catch {
    filePath = path.join(DIST, '404.html');
  }

  try {
    const data = await fs.readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      ...GLOBAL_HEADERS,
      'Content-Type': MIME[ext] || 'application/octet-stream',
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('Not found');
  }
});

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}`;

const browser = await chromium.launch({ headless: true, channel: 'msedge' });
const report = {
  loop: LOOP,
  baseUrl,
  lcpMs: null,
  gsapActive: false,
  scrollTriggerCount: 0,
  consoleErrors: [],
  pageErrors: [],
  cspViolations: [],
  brokenImages: [],
  horizontalOverflowDesktop: false,
  horizontalOverflowMobile: false,
  screenshots: [],
};

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();

  await page.addInitScript(() => {
    window.__LCP_MS = null;
    window.__CSP_VIOLATIONS = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__CSP_VIOLATIONS.push(`${e.violatedDirective}: ${e.blockedURI}`);
    });
    try {
      new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const last = entries[entries.length - 1];
        if (last) window.__LCP_MS = Math.round(last.startTime);
      }).observe({ type: 'largest-contentful-paint', buffered: true });
    } catch {}
  });

  page.on('console', (msg) => {
    if (msg.type() === 'error') report.consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => {
    report.pageErrors.push(String(err));
  });

  await page.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1400);

  // Measure LCP, GSAP status, and desktop hero screenshot
  const heroMetrics = await page.evaluate(() => ({
    lcpMs: window.__LCP_MS,
    gsapActive: Boolean(window.gsap && window.ScrollTrigger),
    scrollTriggerCount: window.ScrollTrigger ? window.ScrollTrigger.getAll().length : 0,
    overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    csp: window.__CSP_VIOLATIONS || [],
  }));
  report.lcpMs = heroMetrics.lcpMs;
  report.gsapActive = heroMetrics.gsapActive;
  report.scrollTriggerCount = heroMetrics.scrollTriggerCount;
  report.horizontalOverflowDesktop = heroMetrics.overflowX;
  report.cspViolations.push(...heroMetrics.csp);

  const shot = async (name) => {
    const file = path.join(OUT_DIR, name);
    await page.screenshot({ path: file, type: 'png' });
    report.screenshots.push(file);
  };

  await shot('01-hero-desktop.png');

  // Scroll cleanly to each chapter so GSAP ScrollTrigger fires & stabilizes
  const scrollToSel = async (sel, offset = -72) => {
    await page.evaluate(
      ({ sel, offset }) => {
        const el = document.querySelector(sel);
        if (el) {
          const top = el.getBoundingClientRect().top + window.scrollY + offset;
          window.scrollTo({ top: Math.max(0, top), behavior: 'instant' });
        }
      },
      { sel, offset }
    );
    await page.waitForTimeout(950);
  };

  await scrollToSel('[data-boundary-section]', -64);
  await shot('02-boundary-desktop.png');

  await scrollToSel('.section.optical', -64);
  // Click through every Product Showcase tab so lazy-loaded tab WebPs decode & get verified
  const showcaseTabs = await page.locator('#home-showcase-tab-overview, [id^="home-showcase-tab-"]').all();
  for (const tab of showcaseTabs) {
    await tab.click();
    await page.waitForTimeout(260);
  }
  if (showcaseTabs.length > 0) {
    await showcaseTabs[0].click();
    await page.waitForTimeout(260);
  }
  await shot('03-workspace-desktop.png');

  await scrollToSel('.editorial-feature', -90);
  await shot('04-provenance-desktop.png');

  await scrollToSel('[data-topology]', -130);
  await shot('05-topology-desktop.png');

  await scrollToSel('[data-cta-horizon]', -40);
  await shot('06-closing-cta-desktop.png');

  // Check ALL images loaded across entire page after scrolling and tab inspection
  const imgAudit = await page.evaluate(() => {
    const broken = [];
    document.querySelectorAll('img').forEach((img) => {
      if (img.closest('[hidden]')) return;
      if (!img.complete || img.naturalWidth === 0) {
        broken.push(img.getAttribute('src') || '(no src)');
      }
    });
    return { total: document.querySelectorAll('img').length, broken };
  });
  report.totalImages = imgAudit.total;
  report.brokenImages = imgAudit.broken;

  // Test /preview-login
  await page.goto(`${baseUrl}/preview-login`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  const loginImgAudit = await page.evaluate(() => {
    const broken = [];
    document.querySelectorAll('img').forEach((img) => {
      if (!img.complete || img.naturalWidth === 0) broken.push(img.getAttribute('src') || '(no src)');
    });
    return { total: document.querySelectorAll('img').length, broken, csp: window.__CSP_VIOLATIONS || [] };
  });
  report.brokenImages.push(...loginImgAudit.broken.map((s) => `[preview-login] ${s}`));
  report.cspViolations.push(...loginImgAudit.csp);
  await shot('07-preview-login.png');

  // Test /platform/ and /security/ studio plates
  await page.goto(`${baseUrl}/platform/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await shot('09-platform-desktop.png');

  await page.goto(`${baseUrl}/security/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  await shot('10-security-desktop.png');

  // Test mobile 390x844 hero + boundary
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const mPage = await mCtx.newPage();
  mPage.on('console', (msg) => {
    if (msg.type() === 'error') report.consoleErrors.push('[mobile] ' + msg.text());
  });
  await mPage.goto(`${baseUrl}/`, { waitUntil: 'networkidle' });
  await mPage.waitForTimeout(1300);
  report.horizontalOverflowMobile = await mPage.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1
  );
  const mShotPath = path.join(OUT_DIR, '08-mobile-hero.png');
  await mPage.screenshot({ path: mShotPath, type: 'png' });
  report.screenshots.push(mShotPath);

  await mCtx.close();
  await ctx.close();
} finally {
  await browser.close();
  server.close();
}

const repPath = path.join(OUT_DIR, 'vision-qa-report.json');
await fs.writeFile(repPath, JSON.stringify(report, null, 2), 'utf8');
console.log('VISION_QA_REPORT:', JSON.stringify({ ...report, screenshots: report.screenshots.length }));
console.log('OUT_DIR:', OUT_DIR);
