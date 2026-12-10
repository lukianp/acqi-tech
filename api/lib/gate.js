'use strict';

/**
 * The preview gate.
 *
 * Access is by shared password. A password may be issued per recipient, so the
 * configuration carries a label with it: the label travels in the signed cookie
 * and is what the access alert reports, which is how a named fund is told apart
 * from a guest pass without ever storing who typed what.
 *
 * Two configuration shapes are accepted:
 *
 *   PREVIEW_PASSWORDS_JSON  a JSON array of { id, label, sha256 }, where sha256
 *                           is the lowercase hex SHA-256 of the password. This
 *                           is the shape the deployment uses.
 *   PREVIEW_PASSWORD        a single plaintext password, kept for backwards
 *                           compatibility. It is hashed in memory and labelled
 *                           "Preview access".
 *
 * Comparison is always over fixed length SHA-256 digests using
 * crypto.timingSafeEqual, so neither the length nor the position of a match
 * leaks.
 */

const crypto = require('crypto');

const COOKIE_NAME = 'acqi_preview';
const MAX_AGE_SECONDS = 60 * 60 * 12;

const DEFAULT_LABEL = 'Preview access';
const LEGACY_ID = 'legacy';
const DEFAULT_ID = 'default';

function digestOf(value) {
  return crypto.createHash('sha256').update(String(value === undefined || value === null ? '' : value)).digest();
}

function secret() {
  const explicit = process.env.PREVIEW_SECRET;
  if (explicit && explicit.length >= 16) return explicit;
  const material = process.env.PREVIEW_PASSWORD || process.env.PREVIEW_PASSWORDS_JSON || '';
  return crypto.createHash('sha256').update('acqi-preview-gate|' + material).digest('hex');
}

/** The configured password entries. Read at call time so tests can swap them. */
function entries() {
  const raw = process.env.PREVIEW_PASSWORDS_JSON;
  if (raw) {
    let parsed = null;
    try {
      parsed = JSON.parse(raw);
    } catch {
      parsed = null;
    }
    if (Array.isArray(parsed)) {
      const list = [];
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue;
        const hash = String(item.sha256 || '').trim().toLowerCase();
        if (!/^[0-9a-f]{64}$/.test(hash)) continue;
        list.push({
          id: String(item.id || 'entry-' + (list.length + 1)),
          label: String(item.label || DEFAULT_LABEL),
          digest: Buffer.from(hash, 'hex')
        });
      }
      if (list.length) return list;
    }
  }

  const single = process.env.PREVIEW_PASSWORD || '';
  if (!single) return [];
  return [{ id: DEFAULT_ID, label: DEFAULT_LABEL, digest: digestOf(single) }];
}

/**
 * Returns { matched: true, id, label } for the entry whose password was given,
 * or { matched: false }. Every entry is compared, so a wrong password costs the
 * same as a right one.
 */
function matchPassword(candidate) {
  const list = entries();
  if (!list.length) return { matched: false };

  const given = digestOf(candidate);
  let found = null;
  for (const entry of list) {
    if (entry.digest.length !== given.length) continue;
    if (crypto.timingSafeEqual(entry.digest, given)) found = entry;
  }

  return found ? { matched: true, id: found.id, label: found.label } : { matched: false };
}

/** Boolean form kept for callers written against the single password gate. */
function passwordMatches(candidate) {
  return matchPassword(candidate).matched === true;
}

function b64url(value) {
  return Buffer.from(String(value), 'utf8')
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function unb64url(value) {
  try {
    return Buffer.from(String(value).replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  } catch {
    return null;
  }
}

function sign(payload) {
  return crypto.createHmac('sha256', secret()).update(payload).digest('hex');
}

/**
 * Issues a signed token carrying the expiry and the identity of the password
 * that was used. The signature covers the whole payload, so neither the expiry
 * nor the label can be edited without invalidating it.
 *
 * The identity argument is optional: a token issued without one is the legacy
 * two part shape and is still accepted.
 */
function issueToken(now, identity) {
  const expiresAt = Math.floor((now || Date.now()) / 1000) + MAX_AGE_SECONDS;
  const who = identity && typeof identity === 'object' ? identity : {};
  const id = String(who.id || LEGACY_ID);
  const label = String(who.label || DEFAULT_LABEL);
  const payload = expiresAt + '.' + b64url(id) + '.' + b64url(label);
  return payload + '.' + sign(payload);
}

/** Verifies a token and returns { valid, id, label, expiresAt }. */
function readToken(token, now) {
  if (!token) return { valid: false };

  const parts = String(token).split('.');
  let expiresAt;
  let payload;
  let given;
  let id = LEGACY_ID;
  let label = DEFAULT_LABEL;

  if (parts.length === 4) {
    expiresAt = Number(parts[0]);
    payload = parts[0] + '.' + parts[1] + '.' + parts[2];
    given = parts[3];
    const decodedId = unb64url(parts[1]);
    const decodedLabel = unb64url(parts[2]);
    if (decodedId === null || decodedLabel === null) return { valid: false };
    id = decodedId;
    label = decodedLabel;
  } else if (parts.length === 2) {
    expiresAt = Number(parts[0]);
    payload = parts[0];
    given = parts[1];
  } else {
    return { valid: false };
  }

  if (!Number.isFinite(expiresAt)) return { valid: false };

  const current = Math.floor((now || Date.now()) / 1000);
  if (expiresAt <= current) return { valid: false };
  if (expiresAt > current + MAX_AGE_SECONDS + 60) return { valid: false };

  const expected = sign(payload);
  if (String(given).length !== expected.length) return { valid: false };
  try {
    if (!crypto.timingSafeEqual(Buffer.from(expected, 'hex'), Buffer.from(String(given), 'hex'))) {
      return { valid: false };
    }
  } catch {
    return { valid: false };
  }

  return { valid: true, id: id, label: label, expiresAt: expiresAt };
}

function tokenValid(token, now) {
  return readToken(token, now).valid === true;
}

function parseCookies(header) {
  const out = {};
  if (!header) return out;
  String(header)
    .split(';')
    .forEach(function (part) {
      const index = part.indexOf('=');
      if (index < 0) return;
      const key = part.slice(0, index).trim();
      const value = part.slice(index + 1).trim();
      if (key) out[key] = decodeURIComponent(value);
    });
  return out;
}

/** The identity behind a request, or { valid: false, id: null, label: null }. */
function getSession(req, now) {
  const cookies = parseCookies(req && req.headers && req.headers.cookie);
  const session = readToken(cookies[COOKIE_NAME], now);
  if (!session.valid) return { valid: false, id: null, label: null };
  return { valid: true, id: session.id, label: session.label };
}

function isAuthorised(req, now) {
  return getSession(req, now).valid;
}

function cookieHeader(token) {
  return (
    COOKIE_NAME +
    '=' +
    encodeURIComponent(token) +
    '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' +
    MAX_AGE_SECONDS
  );
}

function clearCookieHeader() {
  return COOKIE_NAME + '=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
}

/* A crude per-instance throttle. Cold starts reset it, so it is a speed bump
   for automated guessing rather than a durable counter. */
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 8;

function tooManyAttempts(ip, now) {
  const key = String(ip || 'unknown');
  const current = now || Date.now();
  const entry = attempts.get(key);
  if (!entry || current - entry.first > WINDOW_MS) {
    attempts.set(key, { first: current, count: 1 });
    return false;
  }
  entry.count += 1;
  return entry.count > MAX_ATTEMPTS;
}

function clientIp(req) {
  const headers = (req && req.headers) || {};
  const forwarded = headers['x-forwarded-for'];
  if (forwarded) return String(forwarded).split(',')[0].trim();
  return headers['x-azure-clientip'] || headers['x-ms-client-ip'] || 'unknown';
}

/** The country the edge reported, when it reported one. */
function clientCountry(req) {
  const headers = (req && req.headers) || {};
  const country = headers['cf-ipcountry'] || headers['x-azure-clientip-country'] || '';
  return String(country).trim().toUpperCase().slice(0, 2) || 'unknown';
}

module.exports = {
  COOKIE_NAME,
  MAX_AGE_SECONDS,
  entries,
  matchPassword,
  passwordMatches,
  issueToken,
  readToken,
  tokenValid,
  getSession,
  isAuthorised,
  cookieHeader,
  clearCookieHeader,
  tooManyAttempts,
  clientIp,
  clientCountry,
  parseCookies
};
