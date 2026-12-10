'use strict';

/**
 * The preview login page and the gate that issues the preview cookie.
 *
 * A password may be issued per recipient, so the match carries a label. That
 * label is signed into the cookie and reported in the access alert, which is
 * how a named fund pass is told apart from a guest pass.
 *
 * Every outcome raises an alert: a granted login, a refused password and a
 * rate limit lockout. The alert is awaited with a four second budget and can
 * never fail the login. Nothing logged here contains a password, a token or a
 * cookie value.
 */

const {
  matchPassword,
  issueToken,
  cookieHeader,
  clearCookieHeader,
  tooManyAttempts,
  clientIp,
  clientCountry
} = require('../lib/gate');
const { sendPreviewAccessAlert } = require('../lib/mail');

const ALERT_TIMEOUT_MS = 4000;

const ACQI_BIRD_DATA_URI =
  'data:image/webp;base64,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';

const STYLE = `
:root{
  --paper:#fbfaf5;--card:#ffffff;--ink:#111c33;--ink-soft:#3c4a66;--ink-faint:#64718c;
  --red:#c1121f;--red-deep:#960d17;--rule:rgba(17,28,51,.14);--rule-strong:rgba(17,28,51,.34);
  --navy:#071019;--navy-mid:#0d1829;--navy-line:rgba(148,163,184,.2);--cyan:#67e8f9;--cyan-dim:#38bdf8;
  --serif:"Iowan Old Style","Palatino Linotype",Palatino,Georgia,serif;
  --sans:"Segoe UI Variable","Segoe UI",-apple-system,BlinkMacSystemFont,system-ui,sans-serif;
  --mono:"Cascadia Mono",Consolas,"SF Mono",ui-monospace,monospace;
}
*{box-sizing:border-box}
body{
  margin:0;min-height:100vh;display:grid;place-items:center;
  background:radial-gradient(circle at 12% 14%,rgba(56,189,248,.08),transparent 42%),
             radial-gradient(circle at 88% 84%,rgba(193,18,31,.05),transparent 44%),
             var(--paper);
  color:var(--ink);font-family:var(--sans);font-size:15.5px;line-height:1.6;
  padding:clamp(1.25rem,3vw,2.5rem);-webkit-font-smoothing:antialiased;
}
.shell{
  width:100%;max-width:920px;display:grid;grid-template-columns:minmax(0,1.02fr) minmax(0,.98fr);
  background:var(--card);border:1px solid var(--rule);border-radius:14px;overflow:hidden;
  box-shadow:0 24px 64px rgba(17,28,51,.12);
  animation:fadeRise .48s cubic-bezier(.22,.61,.36,1) both;
}
@keyframes fadeRise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.shell{animation:none}}
@media(max-width:780px){.shell{grid-template-columns:minmax(0,1fr)}}

.brief{
  position:relative;
  background:
    radial-gradient(circle at 84% 18%,rgba(56,189,248,.22),transparent 48%),
    radial-gradient(circle at 18% 86%,rgba(193,18,31,.14),transparent 46%),
    repeating-linear-gradient(90deg,rgba(148,163,184,.045) 0 1px,transparent 1px 44px),
    repeating-linear-gradient(0deg,rgba(148,163,184,.045) 0 1px,transparent 1px 44px),
    linear-gradient(155deg,#0d1829 0%,#060d1a 100%);
  color:#f3f6fb;padding:clamp(1.75rem,3.6vw,2.75rem);
  display:flex;flex-direction:column;justify-content:space-between;gap:1.75rem;overflow:hidden;
}
.brief::before{
  content:"";position:absolute;inset:0;pointer-events:none;z-index:1;
  background:linear-gradient(180deg,rgba(6,13,26,.18) 0%,rgba(6,13,26,.65) 100%);
}
.brief>*{position:relative;z-index:2}
.brand{display:inline-flex;align-items:center;gap:.65rem;text-decoration:none;color:#f3f6fb}
.brand__bird{width:38px;height:34px;object-fit:contain;flex:none;display:block}
.mark{font-family:var(--serif);font-size:1.3rem;letter-spacing:.14em;border-right:1px solid var(--navy-line);padding-right:.6rem;line-height:1}
.sub{font-family:var(--mono);font-size:.6rem;letter-spacing:.22em;text-transform:uppercase;color:#94a3b8}

.kicker{
  display:inline-flex;align-items:center;gap:.5rem;font-family:var(--mono);font-size:.68rem;
  letter-spacing:.14em;text-transform:uppercase;color:var(--cyan);margin:0 0 .9rem;
}
.kicker::before{content:"";width:7px;height:7px;border-radius:50%;background:var(--cyan);box-shadow:0 0 8px var(--cyan-dim)}
.brief h2{font-family:var(--serif);font-weight:400;font-size:clamp(1.55rem,2.4vw,2rem);line-height:1.15;margin:0 0 .85rem;color:#ffffff;letter-spacing:-.015em}
.brief p{margin:0;color:#b2bfd4;font-size:.93rem;line-height:1.6}

.deal-card{
  background:rgba(255,255,255,.04);border:1px solid var(--navy-line);border-radius:10px;
  padding:1.05rem 1.15rem;margin-top:1.35rem;
}
.deal-card__eyebrow{font-family:var(--mono);font-size:.64rem;letter-spacing:.14em;text-transform:uppercase;color:#94a3b8;margin:0 0 .35rem}
.deal-card__name{font-weight:600;font-size:.96rem;color:#ffffff;margin:0 0 .2rem}
.deal-card__parties{font-size:.84rem;color:#cbd5e1;margin:0}

.points{list-style:none;margin:1.35rem 0 0;padding:0;display:grid;gap:.65rem}
.points li{display:flex;gap:.65rem;align-items:baseline;font-size:.86rem;color:#cbd5e1;line-height:1.5}
.points li::before{content:"";width:6px;height:6px;border-radius:50%;background:var(--cyan);flex:none;transform:translateY(-1px)}

.brief-foot{
  border-top:1px solid var(--navy-line);padding-top:1rem;font-family:var(--mono);
  font-size:.66rem;letter-spacing:.08em;color:#94a3b8;display:flex;justify-content:space-between;gap:.75rem;flex-wrap:wrap;
}

.gate{
  padding:clamp(1.75rem,3.6vw,2.75rem);display:flex;flex-direction:column;justify-content:center;
}
.gate__eyebrow{font-family:var(--mono);font-size:.68rem;letter-spacing:.15em;text-transform:uppercase;color:var(--red);margin:0 0 .65rem}
h1{font-family:var(--serif);font-weight:400;font-size:clamp(1.75rem,2.7vw,2.2rem);line-height:1.12;margin:0 0 .75rem;letter-spacing:-.016em;color:var(--ink)}
.lead{margin:0 0 1.45rem;color:var(--ink-soft);font-size:.95rem;line-height:1.62}

label{display:block;font-family:var(--mono);font-size:.68rem;letter-spacing:.14em;text-transform:uppercase;color:var(--ink-faint);margin-bottom:.4rem}
input[type="password"]{
  width:100%;font-family:var(--sans);font-size:1rem;padding:.76rem .9rem;
  border:1.5px solid var(--rule-strong);border-radius:6px;background:#ffffff;color:var(--ink);
  transition:border-color .16s ease,box-shadow .16s ease;
}
input[type="password"]:focus-visible{outline:none;border-color:var(--red);box-shadow:0 0 0 3px rgba(193,18,31,.14)}

button{
  margin-top:1.05rem;width:100%;font-family:var(--sans);font-size:.92rem;font-weight:600;
  background:var(--ink);color:#ffffff;border:1.5px solid var(--ink);border-radius:6px;
  padding:.82rem 1.1rem;cursor:pointer;transition:background-color .16s ease,border-color .16s ease,transform .16s ease;
}
button:hover{background:var(--red);border-color:var(--red);transform:translateY(-1px)}
button:focus-visible{outline:2px solid var(--red);outline-offset:3px}

.error{
  border-left:3px solid var(--red);background:rgba(193,18,31,.06);border-radius:0 6px 6px 0;
  padding:.78rem .95rem;font-size:.88rem;color:var(--ink);margin:0 0 1.25rem;line-height:1.55;
}
.help{
  margin:1.45rem 0 0;padding-top:1.15rem;border-top:1px solid var(--rule);
  font-size:.86rem;color:var(--ink-soft);line-height:1.58;
}
.help a{color:var(--ink);font-weight:600;text-decoration-color:var(--red);text-underline-offset:.18em}
.help a:hover{color:var(--red-deep)}

.gate-foot{
  margin-top:1.5rem;display:flex;justify-content:space-between;align-items:center;gap:1rem;flex-wrap:wrap;
  font-family:var(--mono);font-size:.66rem;letter-spacing:.1em;text-transform:uppercase;color:var(--ink-faint);
}
.gate-foot a{color:var(--ink-soft);text-decoration:none;border-bottom:1px solid var(--rule-strong);padding-bottom:1px}
.gate-foot a:hover{color:var(--red-deep);border-bottom-color:var(--red-deep)}
`;

function page(options) {
  const error = options.error
    ? '<p class="error" role="alert">' + options.error + '</p>'
    : '';
  return (
    '<!doctype html><html lang="en-GB"><head><meta charset="utf-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1" />' +
    '<meta name="robots" content="noindex, nofollow, noarchive" />' +
    '<title>Private Product Preview · ACQI Technologies</title><style>' +
    STYLE +
    '</style></head><body><main class="shell">' +
    '<section class="brief" aria-label="About this preview">' +
    '<div>' +
    '<a class="brand" href="https://acqi.tech/" aria-label="ACQI Technologies home">' +
    '<img class="brand__bird" src="' +
    ACQI_BIRD_DATA_URI +
    '" alt="" width="38" height="34" />' +
    '<span class="mark">ACQI</span><span class="sub">Technologies</span></a>' +
    '<p class="kicker" style="margin-top:1.85rem">Interactive workspace</p>' +
    '<h2>A complete sample acquisition, ready to click through.</h2>' +
    '<p>This private environment runs the ACQI desktop interface in your browser with realistic sample data already loaded, so you can inspect the workflows first hand.</p>' +
    '<div class="deal-card">' +
    '<p class="deal-card__eyebrow">Loaded sample deal</p>' +
    '<p class="deal-card__name">Project Halcyon</p>' +
    '<p class="deal-card__parties">Meridian Industrial Holdings acquiring Northstar Aerospace Ltd</p>' +
    '</div>' +
    '<ul class="points">' +
    '<li>Explore the executive overview, discovery views, consolidated records and licensing hub.</li>' +
    '<li>Switch cleanly between Buyer, Seller and Deal perspectives over the same evidence set.</li>' +
    '<li>Completely self-contained and read-only. Nothing connects to a live environment or saves changes.</li>' +
    '</ul>' +
    '</div>' +
    '<div class="brief-foot"><span>Read-only sample data</span><span>No live tenant connection</span></div>' +
    '</section>' +
    '<section class="gate">' +
    '<p class="gate__eyebrow">Private access</p>' +
    '<h1>Open the ACQI preview.</h1>' +
    '<p class="lead">Enter the access password shared with you by Lukian or the ACQI team. Everything inside uses fictional sample data, so feel free to explore every view.</p>' +
    error +
    '<form method="post" action="/preview-login" autocomplete="off">' +
    '<input type="hidden" name="next" value="' +
    options.next +
    '" />' +
    '<label for="password">Access password</label>' +
    '<input id="password" name="password" type="password" placeholder="Enter your invitation password" required autofocus />' +
    '<button type="submit">Open workspace preview</button>' +
    '</form>' +
    '<p class="help">Need an invitation password or having trouble signing in? Email <a href="mailto:operations@acqi.ai">operations@acqi.ai</a> (ACQI Front Desk) or contact Lukian directly and we will send one over.</p>' +
    '<footer class="gate-foot"><span>Issued to invited evaluators</span><a href="https://acqi.tech/">Back to acqi.tech</a></footer>' +
    '</section>' +
    '</main></body></html>'
  );
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readBody(req) {
  const body = req.body;
  if (!body) return {};
  if (typeof body === 'string') {
    try {
      return JSON.parse(body);
    } catch {
      const params = new URLSearchParams(body);
      const out = {};
      params.forEach(function (value, key) {
        out[key] = value;
      });
      return out;
    }
  }
  return body;
}

function safeNext(value) {
  const next = String(value || '/preview/');
  if (next.indexOf('/preview') !== 0 || next.indexOf('//') === 0) return '/preview/';
  return next;
}

function alertDetails(req, event, identity, nextPath) {
  return {
    event: event,
    label: identity && identity.label ? identity.label : 'unrecognised password',
    id: identity && identity.id ? identity.id : 'none',
    ip: clientIp(req),
    country: clientCountry(req),
    userAgent: String((req.headers && req.headers['user-agent']) || 'unknown').slice(0, 300),
    nextPath: nextPath,
    timestamp: new Date().toISOString()
  };
}

/* Best effort. A mail failure must never change what the visitor sees, so the
   outcome is logged and the login carries on. */
async function raiseAlert(details) {
  let outcome;
  try {
    outcome = await sendPreviewAccessAlert(details, { timeoutMs: ALERT_TIMEOUT_MS });
  } catch (error) {
    outcome = {
      ok: false,
      transport: 'none',
      reason: 'alert_threw',
      detail: String((error && error.message) || error)
    };
  }

  console.log(
    '[preview-login] alert ' +
      JSON.stringify({
        event: details.event,
        label: details.label,
        id: details.id,
        transport: outcome && outcome.transport,
        delivered: Boolean(outcome && outcome.ok),
        reason: outcome && outcome.reason,
        status: outcome && outcome.status
      })
  );

  return outcome;
}

module.exports = async function (context, req) {
  const method = (req.method || 'GET').toUpperCase();
  const query = req.query || {};

  if (method !== 'POST') {
    context.res = {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'Content-Security-Policy':
          "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; img-src data:; base-uri 'none'; frame-ancestors 'none'"
      },
      body: page({ next: escapeHtml(safeNext(query.next)) })
    };
    return;
  }

  const ip = clientIp(req);
  const body = readBody(req);
  const next = safeNext(body.next || query.next);

  if (tooManyAttempts(ip)) {
    await raiseAlert(alertDetails(req, 'rate_limited', { label: 'rate limited address', id: 'none' }, next));
    context.res = {
      status: 429,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'Retry-After': '900',
        'X-Robots-Tag': 'noindex, nofollow'
      },
      body: page({
        next: '/preview/',
        error: 'Too many sign-in attempts from this connection. Please wait 15 minutes before trying again, or email operations@acqi.ai for help.'
      })
    };
    return;
  }

  const match = matchPassword(body.password);

  if (!match.matched) {
    await new Promise(function (resolve) {
      setTimeout(resolve, 400);
    });
    await raiseAlert(alertDetails(req, 'login_failed', null, next));
    context.res = {
      status: 401,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Robots-Tag': 'noindex, nofollow',
        'Set-Cookie': clearCookieHeader()
      },
      body: page({
        next: escapeHtml(next),
        error: 'That password was not recognised. Please check your invitation from ACQI, or email operations@acqi.ai if you need a fresh password.'
      })
    };
    return;
  }

  await raiseAlert(alertDetails(req, 'login_success', match, next));

  context.res = {
    status: 302,
    headers: {
      Location: next,
      'Set-Cookie': cookieHeader(issueToken(undefined, { id: match.id, label: match.label })),
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow'
    },
    body: ''
  };
};

module.exports.raiseAlert = raiseAlert;
module.exports.alertDetails = alertDetails;
