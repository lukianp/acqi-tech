/**
 * Boots the gated preview the way a visitor would.
 *
 * The real api/preview Function serves the real bundle, with the real content
 * security policy, over a local HTTP server that injects a valid preview
 * cookie. A headless browser then loads /preview/ and reports whether the app
 * mounts, whether anything was blocked by the policy, and whether the page
 * raised an error.
 *
 * This is the check that proves the policy is not too tight: a policy that
 * blocks the AG Grid expression evaluator, a worker or a lazy chunk shows up
 * here as a violation or a failed request, not in production.
 *
 * Options:
 *   PREVIEW_VERIFY_HASHES   comma separated hash routes to visit after boot,
 *                           for example '#/discovered/applications'
 *   PREVIEW_VERIFY_STRICT   set to 1 to serve the policy without 'unsafe-eval',
 *                           which is how the need for that directive is proved
 *   PREVIEW_VERIFY_PORT     port to listen on, default 4187
 *
 * Usage: node scripts/verify-preview-runtime.mjs
 */

import { createRequire } from 'node:module';
import http from 'node:http';

const require = createRequire(import.meta.url);
const gate = require('../api/lib/gate.js');
const handler = require('../api/preview/index.js');

const REPLICA_ROOT = process.env.ACQI_REPLICA_ROOT || 'D:/Scripts/acqi-web-replica/guiv2';
const PORT = Number(process.env.PREVIEW_VERIFY_PORT || 4187);
const STRICT = process.env.PREVIEW_VERIFY_STRICT === '1';
const HASHES = String(process.env.PREVIEW_VERIFY_HASHES || '')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);

const token = gate.issueToken(undefined, { id: 'verify', label: 'Verification run' });
const cookie = gate.COOKIE_NAME + '=' + encodeURIComponent(token);

const server = http.createServer(async (req, res) => {
  const context = {};
  const fnReq = {
    method: req.method,
    headers: Object.assign({}, req.headers, {
      'x-ms-original-url': 'http://127.0.0.1:' + PORT + req.url,
      cookie: cookie
    }),
    query: {}
  };

  try {
    await handler(context, fnReq);
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(String((error && error.message) || error));
    return;
  }

  const out = context.res || { status: 500, headers: {}, body: '' };
  const headers = Object.assign({}, out.headers);

  if (STRICT && headers['Content-Security-Policy']) {
    headers['Content-Security-Policy'] = headers['Content-Security-Policy'].replace(
      " 'unsafe-eval'",
      ''
    );
  }

  res.writeHead(out.status, headers);
  if (String(req.method).toUpperCase() === 'HEAD') {
    res.end();
    return;
  }
  res.end(out.body);
});

await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));

const base = 'http://127.0.0.1:' + PORT + '/preview/';
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
let browser = null;
let launcher = '';

async function open() {
  let pw;
  try {
    pw = createRequire(REPLICA_ROOT + '/package.json')('playwright');
  } catch {
    return null;
  }
  const chromium = pw.chromium || (pw.default && pw.default.chromium);
  const attempts = [
    { name: 'playwright-chromium', opts: {} },
    { name: 'msedge', opts: { channel: 'msedge' } },
    { name: 'chrome', opts: { channel: 'chrome' } }
  ];
  let lastError = null;
  for (const attempt of attempts) {
    try {
      const launched = await chromium.launch(Object.assign({ headless: true }, attempt.opts));
      launcher = attempt.name;
      return launched;
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('no browser available');
}

async function collect(page) {
  return page.evaluate(() => {
    const text = (document.body && document.body.innerText) || '';
    return {
      title: document.title,
      hash: window.location.hash,
      hasShell: !!document.querySelector('[data-cy="app-shell"]'),
      agGrids: document.querySelectorAll('.ag-root-wrapper').length,
      charts: document.querySelectorAll('svg.recharts-surface, .recharts-wrapper svg').length,
      readOnlyGuard: !!document.querySelector('[data-acqi-readonly-guard]'),
      textLength: text.length,
      mentionsDeal: /Northstar Aerospace/i.test(text),
      policyViolations: window.__policyViolations || [],
      sample: text.slice(0, 240)
    };
  });
}

let exitCode = 0;

try {
  browser = await open();
  if (!browser) {
    console.log('SKIPPED: no Playwright in ' + REPLICA_ROOT + '. The policy is unproven at runtime.');
  } else {
    const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
    const page = await context.newPage();

    await page.addInitScript(() => {
      window.__policyViolations = [];
      document.addEventListener('securitypolicyviolation', (event) => {
        window.__policyViolations.push({
          directive: event.violatedDirective,
          blocked: event.blockedURI,
          source: event.sourceFile,
          line: event.lineNumber
        });
      });
    });

    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    page.on('pageerror', (error) => {
      pageErrors.push(String(error && error.stack ? error.stack : error));
    });
    page.on('requestfailed', (request) => {
      failedRequests.push(request.url() + ' :: ' + (request.failure() ? request.failure().errorText : 'failed'));
    });

    await page.goto(base, { waitUntil: 'domcontentloaded', timeout: 120000 });

    let booted = false;
    try {
      await page.waitForSelector('[data-cy="app-shell"]', { timeout: 120000 });
      booted = true;
    } catch {
      booted = false;
    }

    await page.waitForTimeout(8000);

    const visits = [{ route: 'boot', report: await collect(page) }];

    for (const hash of HASHES) {
      await page.evaluate((value) => {
        window.location.hash = value;
      }, hash);
      await page.waitForTimeout(7000);
      visits.push({ route: hash, report: await collect(page) });
    }

    const violations = visits.reduce(
      (total, visit) => total + visit.report.policyViolations.length,
      0
    );

    const result = {
      launcher,
      url: base,
      strictPolicy: STRICT,
      booted,
      visits: visits.map((visit) => ({
        route: visit.route,
        title: visit.report.title,
        agGrids: visit.report.agGrids,
        charts: visit.report.charts,
        readOnlyGuard: visit.report.readOnlyGuard,
        textLength: visit.report.textLength,
        violations: visit.report.policyViolations.slice(0, 8),
        sample: visit.report.sample
      })),
      policyViolationCount: violations,
      consoleErrorCount: consoleErrors.length,
      pageErrorCount: pageErrors.length,
      failedRequestCount: failedRequests.length,
      consoleErrors: consoleErrors.slice(0, 12),
      pageErrors: pageErrors.slice(0, 12),
      failedRequests: failedRequests.slice(0, 12)
    };

    console.log(JSON.stringify(result, null, 2));

    if (!booted || pageErrors.length > 0) exitCode = 1;
  }
} catch (error) {
  console.error('verification failed: ' + String((error && error.stack) || error));
  exitCode = 1;
} finally {
  try {
    if (browser) await browser.close();
  } catch {
    /* closing is best effort */
  }
  try {
    server.close();
  } catch {
    /* closing is best effort */
  }
}

process.exit(exitCode);
