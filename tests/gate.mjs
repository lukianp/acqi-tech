/**
 * Gate tests.
 *
 * The point of the gate is that /preview is unreachable without a password.
 * These tests prove:
 *   1. the token helpers behave (round trip, expiry, tamper, label);
 *   2. several passwords can be configured at once and each reports its own
 *      label, and a password that is not configured is refused;
 *   3. the preview Function refuses unauthenticated requests, serves only an
 *      authenticated one, and never serves a path that escapes the bundle;
 *   4. every login outcome raises an access alert over Microsoft Graph with the
 *      right recipient and label, and no secret reaches a message or a log;
 *   5. the assertions actually catch a broken gate. A naive handler that always
 *      serves the shell is run through the same check and must FAIL. That last
 *      part is the red-first record: it shows the test is not a rubber stamp.
 *
 * Run: node tests/gate.mjs
 */

import { createRequire } from 'node:module';
import { createHash, createHmac } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { test, assert, equal, includes, excludes, run, failure } from './harness.mjs';

const require = createRequire(import.meta.url);

const ROOT = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');

const sha256 = (value) => createHash('sha256').update(String(value)).digest('hex');

const FUND_PASSWORD = 'fund-password-not-the-real-one';
const GUEST_PASSWORD = 'guest-password-not-the-real-one';

const PASSWORDS = [
  { id: 'no-excuses', label: 'No Excuses VC Fund', sha256: sha256(FUND_PASSWORD) },
  { id: 'guest-01', label: 'Guest Access 01', sha256: sha256(GUEST_PASSWORD) }
];

process.env.PREVIEW_PASSWORDS_JSON = JSON.stringify(PASSWORDS);
delete process.env.PREVIEW_PASSWORD;
delete process.env.PREVIEW_SECRET;

const gate = require('../api/lib/gate.js');
const mail = require('../api/lib/mail.js');
const { inspectBundle, describe } = await import('../scripts/inspect-preview-bundle.mjs');

/* A small stand-in bundle, so the serving tests do not depend on the 67 MB
   replica being present and do not read real preview content. */
const MARKER = 'ACQI-PREVIEW-FIXTURE-SHELL';
const fixtureRoot = await mkdtemp(join(tmpdir(), 'acqi-preview-'));
const emptyRoot = await mkdtemp(join(tmpdir(), 'acqi-preview-empty-'));

await mkdir(join(fixtureRoot, 'assets'), { recursive: true });
await writeFile(
  join(fixtureRoot, 'index.html'),
  '<!doctype html><html lang="en-GB"><head><title>ACQI</title>' +
    '<link href="/preview/assets/style.abcdef12.css" rel="stylesheet"></head>' +
    '<body><div id="root"></div>' +
    MARKER +
    '<script defer src="/preview/runtime.abc12345.js"></script></body></html>',
  'utf8'
);
await writeFile(join(fixtureRoot, 'runtime.abc12345.js'), 'console.log("runtime");\n', 'utf8');
await writeFile(join(fixtureRoot, 'assets', 'style.abcdef12.css'), 'body{color:#fff}\n', 'utf8');
await writeFile(join(fixtureRoot, 'assets', 'logo.png'), Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));

process.env.PREVIEW_STATIC_ROOT = fixtureRoot;

const GRAPH_ENV = {
  ACQI_GRAPH_TENANT_ID: 'test-tenant',
  ACQI_GRAPH_CLIENT_ID: 'test-client',
  ACQI_GRAPH_CLIENT_SECRET: 'test-secret-value',
  ACQI_GRAPH_SENDER_UPN: 'preview@acqi.tech',
  ACQI_ALERT_TO: undefined,
  ACQI_MAIL_ENDPOINT: undefined
};

const NO_GRAPH_ENV = {
  ACQI_GRAPH_TENANT_ID: undefined,
  ACQI_GRAPH_CLIENT_ID: undefined,
  ACQI_GRAPH_CLIENT_SECRET: undefined,
  ACQI_GRAPH_SENDER_UPN: undefined,
  ACQI_MAIL_ENDPOINT: undefined
};

function request(overrides) {
  return Object.assign({ method: 'GET', headers: {}, query: {} }, overrides || {});
}

function authed(overrides) {
  const token = gate.issueToken(undefined, { id: 'no-excuses', label: 'No Excuses VC Fund' });
  const extra = overrides || {};
  const headers = Object.assign(
    { accept: 'text/html', cookie: gate.COOKIE_NAME + '=' + encodeURIComponent(token) },
    extra.headers || {}
  );
  return request(Object.assign({}, extra, { headers: headers }));
}

async function invoke(handler, req) {
  const context = {};
  await handler(context, req);
  return context.res;
}

function bodyText(response) {
  if (!response) return '';
  return typeof response.body === 'string' ? response.body : Buffer.from(response.body || '').toString('utf8');
}

async function withEnv(values, fn) {
  const saved = {};
  for (const key of Object.keys(values)) {
    saved[key] = process.env[key];
    if (values[key] === undefined) delete process.env[key];
    else process.env[key] = values[key];
  }
  try {
    return await fn();
  } finally {
    for (const key of Object.keys(saved)) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
}

function graphMock() {
  const calls = [];
  const fetchImpl = async function (url, init) {
    calls.push({ url: String(url), init: init || {} });
    if (String(url).indexOf('login.microsoftonline.com') >= 0) {
      return { ok: true, status: 200, json: async () => ({ access_token: 'test-access-token' }) };
    }
    return { ok: true, status: 202, json: async () => ({}) };
  };
  fetchImpl.calls = calls;
  return fetchImpl;
}

/** The core assertion: an unauthenticated request must never receive the shell. */
function assertRefused(response) {
  assert(response, 'the handler produced no response');
  const body = bodyText(response);
  equal(body.indexOf(MARKER) >= 0, false, 'unauthenticated response leaked the preview shell');
  assert(
    response.status === 401 || response.status === 302 || response.status === 403,
    'expected a refusal status, received ' + response.status
  );
  if (response.status === 302) {
    includes(response.headers.Location, '/preview-login', 'refusal must redirect to the gate');
  }
}

/* ------------------------------------------------------------- passwords */

test('each configured password matches and reports its own label', () => {
  const fund = gate.matchPassword(FUND_PASSWORD);
  equal(fund.matched, true);
  equal(fund.id, 'no-excuses');
  equal(fund.label, 'No Excuses VC Fund');

  const guest = gate.matchPassword(GUEST_PASSWORD);
  equal(guest.matched, true);
  equal(guest.id, 'guest-01');
  equal(guest.label, 'Guest Access 01');
});

test('a password that is not configured matches nothing', () => {
  const result = gate.matchPassword('not-a-configured-password');
  equal(result.matched, false);
  equal(result.id, undefined);
  equal(result.label, undefined);
  equal(gate.passwordMatches('not-a-configured-password'), false);
  equal(gate.passwordMatches(''), false);
  equal(gate.passwordMatches(undefined), false);
  equal(gate.passwordMatches(null), false);
});

test('passwordMatches stays boolean for callers written against the old gate', () => {
  equal(gate.passwordMatches(FUND_PASSWORD), true);
  equal(gate.passwordMatches(GUEST_PASSWORD), true);
});

test('a single PREVIEW_PASSWORD still works when no list is configured', async () => {
  await withEnv({ PREVIEW_PASSWORDS_JSON: undefined, PREVIEW_PASSWORD: 'single-password' }, () => {
    const match = gate.matchPassword('single-password');
    equal(match.matched, true);
    equal(match.label, 'Preview access');
    equal(gate.passwordMatches('single-password'), true);
    equal(gate.passwordMatches(FUND_PASSWORD), false);
  });
});

test('a malformed password list falls back rather than opening the gate', async () => {
  await withEnv({ PREVIEW_PASSWORDS_JSON: '{not json', PREVIEW_PASSWORD: 'single-password' }, () => {
    equal(gate.passwordMatches('single-password'), true);
  });
  await withEnv({ PREVIEW_PASSWORDS_JSON: '{not json', PREVIEW_PASSWORD: undefined }, () => {
    equal(gate.passwordMatches('single-password'), false);
    equal(gate.matchPassword('anything').matched, false);
  });
});

test('an entry without a usable sha256 is ignored', async () => {
  const list = JSON.stringify([
    { id: 'broken', label: 'Broken', sha256: 'not-a-hash' },
    { id: 'good', label: 'Good', sha256: sha256('good-password') }
  ]);
  await withEnv({ PREVIEW_PASSWORDS_JSON: list }, () => {
    equal(gate.matchPassword('good-password').label, 'Good');
    equal(gate.matchPassword('broken').matched, false);
  });
});

test('password comparison refuses everything when nothing is configured', async () => {
  await withEnv({ PREVIEW_PASSWORDS_JSON: undefined, PREVIEW_PASSWORD: undefined }, () => {
    equal(gate.passwordMatches(''), false);
    equal(gate.passwordMatches('anything'), false);
    equal(gate.matchPassword('anything').matched, false);
  });
});

/* ---------------------------------------------------------------- tokens */

test('issued token validates and a tampered token does not', () => {
  const token = gate.issueToken(undefined, { id: 'no-excuses', label: 'No Excuses VC Fund' });
  equal(gate.tokenValid(token), true);
  const parts = token.split('.');
  equal(gate.tokenValid(parts[0] + '.' + 'f'.repeat(parts[1].length)), false);
  equal(gate.tokenValid(parts[0] + '.' + parts[1].slice(0, -1)), false);
  equal(gate.tokenValid('not-a-token'), false);
  equal(gate.tokenValid(''), false);
});

test('expired token and far-future token are refused', () => {
  const now = Date.now();
  const past = gate.issueToken(now - gate.MAX_AGE_SECONDS * 1000 - 5000);
  equal(gate.tokenValid(past, now), false);
  const future = gate.issueToken(now + 60 * 60 * 1000);
  equal(gate.tokenValid(future, now), false);
});

test('the signed cookie carries the label and the label cannot be edited', () => {
  const token = gate.issueToken(undefined, { id: 'guest-01', label: 'Guest Access 01' });
  const session = gate.getSession({ headers: { cookie: gate.COOKIE_NAME + '=' + encodeURIComponent(token) } });
  equal(session.valid, true);
  equal(session.id, 'guest-01');
  equal(session.label, 'Guest Access 01');

  const parts = token.split('.');
  const forgedLabel = Buffer.from('No Excuses VC Fund', 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  const forged = parts[0] + '.' + parts[1] + '.' + forgedLabel + '.' + parts[3];
  const forgedSession = gate.getSession({ headers: { cookie: gate.COOKIE_NAME + '=' + encodeURIComponent(forged) } });
  equal(forgedSession.valid, false);
  equal(forgedSession.label, null);
  equal(forgedSession.id, null);
});

test('a cookie issued before the label existed is still accepted', () => {
  const expiresAt = Math.floor(Date.now() / 1000) + 600;
  const material = process.env.PREVIEW_PASSWORD || process.env.PREVIEW_PASSWORDS_JSON || '';
  const secret = createHash('sha256').update('acqi-preview-gate|' + material).digest('hex');
  const signature = createHmac('sha256', secret).update(String(expiresAt)).digest('hex');
  const session = gate.getSession({
    headers: { cookie: gate.COOKIE_NAME + '=' + encodeURIComponent(expiresAt + '.' + signature) }
  });
  equal(session.valid, true);
  equal(session.label, 'Preview access');
});

test('isAuthorised reads only the named cookie', () => {
  const token = gate.issueToken();
  equal(gate.isAuthorised({ headers: { cookie: gate.COOKIE_NAME + '=' + encodeURIComponent(token) } }), true);
  equal(gate.isAuthorised({ headers: { cookie: 'other=' + encodeURIComponent(token) } }), false);
  equal(gate.isAuthorised({ headers: {} }), false);
});

test('cookie header is HttpOnly, Secure and path-scoped', () => {
  const header = gate.cookieHeader(gate.issueToken());
  includes(header, 'HttpOnly');
  includes(header, 'Secure');
  includes(header, 'SameSite=Lax');
  includes(header, 'Path=/');
  includes(gate.clearCookieHeader(), 'Max-Age=0');
});

test('throttle blocks repeated attempts from one address', () => {
  const ip = 'test-ip-' + Math.random();
  for (let i = 0; i < 8; i += 1) {
    equal(gate.tooManyAttempts(ip), false, 'attempt ' + (i + 1) + ' should be allowed');
  }
  equal(gate.tooManyAttempts(ip), true, 'the ninth attempt should be blocked');
});

test('clientIp and clientCountry read the edge headers', () => {
  equal(gate.clientIp({ headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1' } }), '203.0.113.9');
  equal(gate.clientIp({ headers: { 'x-azure-clientip': '198.51.100.7' } }), '198.51.100.7');
  equal(gate.clientIp({ headers: {} }), 'unknown');
  equal(gate.clientCountry({ headers: { 'cf-ipcountry': 'gb' } }), 'GB');
  equal(gate.clientCountry({ headers: {} }), 'unknown');
});

/* -------------------------------------------------------- preview Function */

test('preview Function refuses an unauthenticated document request', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(handler, request({ headers: { accept: 'text/html' } }));
  assertRefused(res);
  equal(res.status, 302);
});

test('preview Function returns a hard refusal to an unauthenticated asset request', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    request({
      headers: { accept: '*/*', 'x-ms-original-url': 'https://acqi.tech/preview/runtime.abc12345.js' }
    })
  );
  assertRefused(res);
  equal(res.status, 401);
});

test('preview Function refuses a request with only the wrong cookie', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    request({ headers: { accept: 'text/html', cookie: gate.COOKIE_NAME + '=9999999999.deadbeef' } })
  );
  assertRefused(res);
});

test('preview Function serves the shell to a valid cookie', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    authed({ headers: { 'x-ms-original-url': 'https://acqi.tech/preview/' } })
  );
  equal(res.status, 200);
  includes(bodyText(res), MARKER);
  includes(res.headers['X-Robots-Tag'], 'noindex');
  equal(res.headers['Cache-Control'].indexOf('no-store'), 0);
  includes(res.headers['Content-Security-Policy'], "default-src 'self'");
  includes(res.headers['X-ACQI-Preview'], 'read-only');
});

test('preview Function serves an asset with its exact content type', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    authed({
      headers: { accept: '*/*', 'x-ms-original-url': 'https://acqi.tech/preview/runtime.abc12345.js' }
    })
  );
  equal(res.status, 200);
  equal(res.headers['Content-Type'], 'text/javascript; charset=utf-8');
  includes(bodyText(res), 'runtime');
  includes(res.headers['Cache-Control'], 'immutable');
});

test('preview Function serves a binary asset byte for byte', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    authed({ headers: { accept: '*/*', 'x-ms-original-url': 'https://acqi.tech/preview/assets/logo.png' } })
  );
  equal(res.status, 200);
  equal(res.headers['Content-Type'], 'image/png');
  equal(Buffer.from(res.body).length, 8);
  equal(Buffer.from(res.body)[1], 80);
});

test('preview Function falls back to the shell for an app route', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    authed({ headers: { 'x-ms-original-url': 'https://acqi.tech/preview/discovery/inventory' } })
  );
  equal(res.status, 200);
  equal(res.headers['Content-Type'], 'text/html; charset=utf-8');
  includes(bodyText(res), MARKER);
});

test('preview Function answers 404 for a missing asset rather than the shell', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    authed({ headers: { accept: '*/*', 'x-ms-original-url': 'https://acqi.tech/preview/assets/missing.js' } })
  );
  equal(res.status, 404);
  excludes(bodyText(res), MARKER);
});

test('preview Function refuses a file type it does not serve', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    authed({ headers: { accept: '*/*', 'x-ms-original-url': 'https://acqi.tech/preview/secrets.env' } })
  );
  equal(res.status, 404);
});

test('preview Function refuses a path that escapes the bundle', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    authed({
      headers: { accept: '*/*', 'x-ms-original-url': 'https://acqi.tech/preview/..%2f..%2fpackage.json' }
    })
  );
  equal(res.status, 403);
  excludes(bodyText(res), '"name"');
});

test('preview Function refuses a backslash traversal and a NUL byte', async () => {
  const handler = require('../api/preview/index.js');
  const backslash = await invoke(
    handler,
    authed({
      headers: { accept: '*/*', 'x-ms-original-url': 'https://acqi.tech/preview/..\\..\\package.json' }
    })
  );
  // The URL parser folds a backslash into a path separator, so this one is
  // normalised away before it can reach the file system. What matters is
  // that nothing outside the bundle is ever served.
  assert(
    backslash.status === 400 || backslash.status === 404,
    'a backslash traversal was served: ' + backslash.status
  );
  excludes(bodyText(backslash), '"name"');

  const nul = await invoke(
    handler,
    authed({ headers: { accept: '*/*', 'x-ms-original-url': 'https://acqi.tech/preview/index.html%00.png' } })
  );
  equal(nul.status, 400);
});

test('preview Function normalises a plain ../ and still serves nothing outside', async () => {
  const handler = require('../api/preview/index.js');
  const res = await invoke(
    handler,
    authed({ headers: { accept: '*/*', 'x-ms-original-url': 'https://acqi.tech/preview/../../package.json' } })
  );
  equal(res.status, 404);
  excludes(bodyText(res), '"name"');
});

test('preview Function reports a missing bundle instead of pretending', async () => {
  const handler = require('../api/preview/index.js');
  await withEnv({ PREVIEW_STATIC_ROOT: emptyRoot }, async () => {
    const res = await invoke(handler, authed({ headers: { 'x-ms-original-url': 'https://acqi.tech/preview/' } }));
    equal(res.status, 503);
  });
});

test('the shipped preview bundle is present and servable', async () => {
  const report = await inspectBundle(join(ROOT, 'api', 'preview', 'static'));
  if (!report.exists) {
    console.log('        SKIPPED: no bundle copied. Run node scripts/copy-preview-bundle.mjs.');
    return;
  }
  assert(report.problems.length === 0, 'bundle problems:\n' + report.problems.join('\n'));
  console.log('        ' + describe(report));
});

/* ------------------------------------------------------------- login flow */

test('the SWA routes carry the same policy the Function sends', async () => {
  const handler = require('../api/preview/index.js');
  const config = JSON.parse(await readFile(join(ROOT, 'staticwebapp.config.json'), 'utf8'));
  const routes = config.routes.filter((route) => route.route === '/preview' || route.route === '/preview/*');
  equal(routes.length, 2, 'both preview routes must be configured');
  for (const route of routes) {
    equal(
      route.headers && route.headers['Content-Security-Policy'],
      handler.CSP,
      'the route policy for ' + route.route + ' has drifted from the Function'
    );
  }
});

test('preview-login rejects a wrong password without issuing a cookie', async () => {
  const handler = require('../api/preview-login/index.js');
  const res = await invoke(handler, {
    method: 'POST',
    headers: { 'x-forwarded-for': '198.51.100.' + Math.floor(Math.random() * 200) },
    query: {},
    body: { password: 'wrong', next: '/preview/' }
  });
  equal(res.status, 401);
  equal(res.headers['Set-Cookie'].indexOf(gate.COOKIE_NAME + '=;'), 0);
  assert(res.headers['Set-Cookie'].indexOf('Max-Age=0') > 0, 'a refused login must clear the cookie');
});

test('preview-login issues a labelled cookie and raises a Graph alert', async () => {
  const handler = require('../api/preview-login/index.js');
  const mock = graphMock();
  const originalFetch = globalThis.fetch;
  const originalLog = console.log;
  const logs = [];
  globalThis.fetch = mock;
  console.log = function () {
    logs.push(Array.prototype.slice.call(arguments).join(' '));
  };

  let res = null;
  try {
    await withEnv(GRAPH_ENV, async () => {
      res = await invoke(handler, {
        method: 'POST',
        headers: {
          'x-forwarded-for': '198.51.100.11',
          'cf-ipcountry': 'GB',
          'user-agent': 'TestAgent/1.0'
        },
        query: {},
        body: { password: FUND_PASSWORD, next: '/preview/discovery' }
      });
    });
  } finally {
    globalThis.fetch = originalFetch;
    console.log = originalLog;
  }

  equal(res.status, 302);
  equal(res.headers.Location, '/preview/discovery');

  const cookie = res.headers['Set-Cookie'];
  includes(cookie, gate.COOKIE_NAME + '=');
  const value = decodeURIComponent(cookie.split(';')[0].split('=')[1]);
  const session = gate.getSession({ headers: { cookie: gate.COOKIE_NAME + '=' + encodeURIComponent(value) } });
  equal(session.valid, true);
  equal(session.id, 'no-excuses');
  equal(session.label, 'No Excuses VC Fund');

  equal(mock.calls.length, 2, 'expected a token call and a sendMail call');

  const tokenCall = mock.calls[0];
  includes(tokenCall.url, 'login.microsoftonline.com/test-tenant/oauth2/v2.0/token');
  includes(tokenCall.init.body, 'grant_type=client_credentials');
  includes(tokenCall.init.body, 'client_id=test-client');
  includes(tokenCall.init.body, 'scope=https%3A%2F%2Fgraph.microsoft.com%2F.default');

  const sendCall = mock.calls[1];
  includes(sendCall.url, 'graph.microsoft.com/v1.0/users/preview%40acqi.tech/sendMail');
  equal(sendCall.init.headers.Authorization, 'Bearer test-access-token');

  const payload = JSON.parse(sendCall.init.body);
  equal(payload.saveToSentItems, true);
  equal(payload.message.toRecipients[0].emailAddress.address, 'operations@acqi.ai');
  includes(payload.message.subject, 'No Excuses VC Fund');
  includes(payload.message.body.content, 'No Excuses VC Fund');
  includes(payload.message.body.content, '198.51.100.11');
  includes(payload.message.body.content, 'GB');
  includes(payload.message.body.content, '/preview/discovery');
  excludes(JSON.stringify(payload), 'test-secret-value');
  excludes(JSON.stringify(payload), 'test-access-token');
  excludes(JSON.stringify(payload), FUND_PASSWORD);

  const logText = logs.join('\n');
  includes(logText, 'No Excuses VC Fund');
  excludes(logText, FUND_PASSWORD);
  excludes(logText, 'test-access-token');
  excludes(logText, 'test-secret-value');
});

test('preview-login refuses a password that is not configured and still alerts', async () => {
  const handler = require('../api/preview-login/index.js');
  const mock = graphMock();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;
  let res = null;
  try {
    await withEnv(GRAPH_ENV, async () => {
      res = await invoke(handler, {
        method: 'POST',
        headers: { 'x-forwarded-for': '198.51.100.' + (150 + Math.floor(Math.random() * 40)) },
        query: {},
        body: { password: 'not-a-configured-password', next: '/preview/' }
      });
    });
  } finally {
    globalThis.fetch = originalFetch;
  }

  equal(res.status, 401);
  equal(mock.calls.length, 2, 'a refused password must still raise an alert');
  const payload = JSON.parse(mock.calls[1].init.body);
  includes(payload.message.subject, 'Preview password refused');
  excludes(JSON.stringify(payload), 'not-a-configured-password');
});

test('preview-login locks out and alerts after too many attempts', async () => {
  const handler = require('../api/preview-login/index.js');
  const mock = graphMock();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = mock;
  const ip = '198.51.100.' + (200 + Math.floor(Math.random() * 50));
  let blocked = null;
  try {
    await withEnv(GRAPH_ENV, async () => {
      for (let i = 0; i < 8; i += 1) {
        const res = await invoke(handler, {
          method: 'POST',
          headers: { 'x-forwarded-for': ip },
          query: {},
          body: { password: 'wrong' }
        });
        equal(res.status, 401, 'attempt ' + (i + 1) + ' should be answered, not locked out');
      }
      blocked = await invoke(handler, {
        method: 'POST',
        headers: { 'x-forwarded-for': ip },
        query: {},
        body: { password: 'wrong' }
      });
    });
  } finally {
    globalThis.fetch = originalFetch;
  }

  equal(blocked.status, 429);
  includes(blocked.headers['Retry-After'], '900');
  const last = JSON.parse(mock.calls[mock.calls.length - 1].init.body);
  includes(last.message.subject, 'Preview rate limit reached');
});

/* ------------------------------------------------------------- alert unit */

test('sendPreviewAccessAlert builds the token request and the sendMail payload', async () => {
  const mock = graphMock();
  await withEnv(GRAPH_ENV, async () => {
    const outcome = await mail.sendPreviewAccessAlert(
      {
        event: 'login_success',
        label: 'No Excuses VC Fund',
        id: 'no-excuses',
        ip: '198.51.100.11',
        country: 'GB',
        userAgent: 'TestAgent/1.0',
        nextPath: '/preview/',
        timestamp: '2026-12-10T09:30:00.000Z'
      },
      { fetch: mock }
    );
    equal(outcome.ok, true);
    equal(outcome.transport, 'graph');
    equal(outcome.to, 'operations@acqi.ai');
    excludes(JSON.stringify(outcome), 'test-secret-value');
    excludes(JSON.stringify(outcome), 'test-access-token');
  });

  equal(mock.calls.length, 2);
  const payload = JSON.parse(mock.calls[1].init.body);
  equal(payload.message.toRecipients[0].emailAddress.address, 'operations@acqi.ai');
  includes(payload.message.subject, 'No Excuses VC Fund');
  includes(payload.message.body.content, 'UTC: 2026-12-10T09:30:00.000Z');
  includes(payload.message.body.content, 'London:');
  includes(payload.message.body.content, 'TestAgent/1.0');
});

test('the alert falls back to the webhook when Graph is not configured', async () => {
  const mock = graphMock();
  await withEnv(
    Object.assign({}, NO_GRAPH_ENV, { ACQI_MAIL_ENDPOINT: 'https://example.invalid/mail' }),
    async () => {
      const outcome = await mail.sendPreviewAccessAlert(
        { event: 'login_failed', label: 'unrecognised password', id: 'none' },
        { fetch: mock }
      );
      equal(outcome.ok, true);
      equal(outcome.transport, 'webhook');
    }
  );
  equal(mock.calls.length, 1);
  includes(mock.calls[0].url, 'example.invalid/mail');
});

test('the alert reports alert_unconfigured when no transport is set', async () => {
  await withEnv(NO_GRAPH_ENV, async () => {
    const outcome = await mail.sendPreviewAccessAlert({ event: 'login_success', label: 'No Excuses VC Fund' });
    equal(outcome.ok, false);
    equal(outcome.transport, 'none');
    equal(outcome.reason, 'alert_unconfigured');
  });
});

test('a Graph token failure is reported and never thrown', async () => {
  const failing = async function () {
    return { ok: false, status: 401, json: async () => ({}) };
  };
  await withEnv(GRAPH_ENV, async () => {
    const outcome = await mail.sendPreviewAccessAlert({ event: 'login_success' }, { fetch: failing });
    equal(outcome.ok, false);
    equal(outcome.reason, 'graph_token_failed');
    equal(outcome.status, 401);
  });
});

test('a transport that throws is contained', async () => {
  const throwing = async function () {
    throw new Error('network down');
  };
  await withEnv(GRAPH_ENV, async () => {
    const outcome = await mail.sendPreviewAccessAlert({ event: 'login_success' }, { fetch: throwing });
    equal(outcome.ok, false);
    equal(outcome.reason, 'alert_failed');
  });
});

/* ---------------------------------------------------------------- RED proof */

test('RED: a gate that always serves is caught by these assertions', async () => {
  const naive = async function (context) {
    const body = await readFile(join(fixtureRoot, 'index.html'), 'utf8');
    context.res = {
      status: 200,
      headers: { 'Content-Type': 'text/html; charset=utf-8' },
      body: body
    };
  };
  const res = await invoke(naive, request({ headers: { accept: 'text/html' } }));
  const leaked = await failure(() => assertRefused(res));
  assert(leaked, 'the leak assertion failed to notice an open gate, so it proves nothing');
  console.log('        RED proof: open gate rejected with "' + leaked + '"');
});

await run('gate');

await rm(fixtureRoot, { recursive: true, force: true });
await rm(emptyRoot, { recursive: true, force: true });
