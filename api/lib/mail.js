'use strict';

/**
 * Mail transport.
 *
 * Two jobs live here:
 *
 *   deliver()               the contact form. Unchanged: until a transport is
 *                           configured it reports the truth and the form offers a
 *                           mail link instead of pretending to have sent.
 *
 *   sendPreviewAccessAlert() the gated preview access alert. Every successful
 *                           login, every refused password and every rate limit
 *                           lockout raises one, so a named fund pass and a guest
 *                           pass can be told apart in the operations mailbox.
 *
 * The alert prefers Microsoft Graph, called directly over fetch with no extra
 * dependency: a client credentials token, then sendMail as the configured
 * sender. If the Graph variables are absent it falls back to the same
 * ACQI_MAIL_ENDPOINT webhook the contact form uses. With neither set it
 * reports alert_unconfigured and the caller carries on.
 *
 * No password, token or cookie value is ever placed in a message or a log line.
 */

const TIMEOUT_MS = 8000;
const ALERT_TIMEOUT_MS = 4000;
const DEFAULT_ALERT_TO = 'operations@acqi.ai';

function configuration() {
  return {
    endpoint: process.env.ACQI_MAIL_ENDPOINT || '',
    key: process.env.ACQI_MAIL_KEY || '',
    to: process.env.ACQI_MAIL_TO || '',
    from: process.env.ACQI_MAIL_FROM || ''
  };
}

function isConfigured() {
  const config = configuration();
  return Boolean(config.endpoint && config.to && config.from);
}

async function deliver(message) {
  const config = configuration();
  if (!config.endpoint || !config.to || !config.from) {
    return { ok: false, reason: 'mail_unconfigured' };
  }

  const payload = {
    from: config.from,
    to: config.to,
    replyTo: message.email,
    subject: '[acqi.tech] ' + message.topic + ': ' + message.name,
    text: [
      'Name: ' + message.name,
      'Email: ' + message.email,
      'Organisation: ' + (message.organisation || '(not given)'),
      'Topic: ' + message.topic,
      'Received: ' + new Date().toISOString(),
      '',
      message.message
    ].join('\n')
  };

  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, TIMEOUT_MS);

  try {
    const response = await fetch(config.endpoint, {
      method: 'POST',
      headers: Object.assign(
        { 'Content-Type': 'application/json' },
        config.key ? { Authorization: 'Bearer ' + config.key } : {}
      ),
      body: JSON.stringify(payload),
      signal: controller.signal
    });
    if (!response.ok) {
      return { ok: false, reason: 'mail_failed', status: response.status };
    }
    return { ok: true };
  } catch (error) {
    return { ok: false, reason: 'mail_failed', detail: String((error && error.message) || error) };
  } finally {
    clearTimeout(timer);
  }
}

/* ------------------------------------------------------------------ alerts */

function alertConfiguration() {
  return {
    tenantId: process.env.ACQI_GRAPH_TENANT_ID || '',
    clientId: process.env.ACQI_GRAPH_CLIENT_ID || '',
    clientSecret: process.env.ACQI_GRAPH_CLIENT_SECRET || '',
    sender: process.env.ACQI_GRAPH_SENDER_UPN || '',
    to: process.env.ACQI_ALERT_TO || DEFAULT_ALERT_TO,
    endpoint: process.env.ACQI_MAIL_ENDPOINT || '',
    key: process.env.ACQI_MAIL_KEY || ''
  };
}

function graphReady(config) {
  return Boolean(config.tenantId && config.clientId && config.clientSecret && config.sender);
}

function eventTitle(event) {
  if (event === 'login_success') return 'Preview access granted';
  if (event === 'login_failed') return 'Preview password refused';
  if (event === 'rate_limited') return 'Preview rate limit reached';
  return 'Preview event';
}

function londonTime(date) {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/London',
      dateStyle: 'full',
      timeStyle: 'long'
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function alertContent(alert) {
  const event = String(alert.event || 'unknown');
  const label = String(alert.label || 'unlabelled access');
  const id = String(alert.id || 'unknown');

  let stamp = new Date();
  if (alert.timestamp) {
    const parsed = new Date(alert.timestamp);
    if (!Number.isNaN(parsed.getTime())) stamp = parsed;
  }

  return {
    subject: '[acqi.tech preview] ' + eventTitle(event) + ': ' + label,
    text: [
      'A gated preview event was recorded on acqi.tech.',
      '',
      'Event: ' + eventTitle(event),
      'Password label: ' + label,
      'Password id: ' + id,
      'Address: ' + String(alert.ip || 'unknown'),
      'Country: ' + String(alert.country || 'unknown'),
      'Next path: ' + String(alert.nextPath || '/preview/'),
      'User agent: ' + String(alert.userAgent || 'unknown'),
      'UTC: ' + stamp.toISOString(),
      'London: ' + londonTime(stamp),
      '',
      'This message carries no password, token or cookie value.'
    ].join('\n')
  };
}

async function sendViaGraph(config, content, fetchImpl, signal) {
  const tokenUrl =
    'https://login.microsoftonline.com/' + encodeURIComponent(config.tenantId) + '/oauth2/v2.0/token';
  const form = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    scope: 'https://graph.microsoft.com/.default'
  }).toString();

  const tokenResponse = await fetchImpl(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form,
    signal: signal
  });

  if (!tokenResponse.ok) {
    return { ok: false, transport: 'graph', reason: 'graph_token_failed', status: tokenResponse.status };
  }

  const token = await tokenResponse.json();
  const accessToken = token && token.access_token;
  if (!accessToken) {
    return { ok: false, transport: 'graph', reason: 'graph_token_missing' };
  }

  const sendUrl =
    'https://graph.microsoft.com/v1.0/users/' + encodeURIComponent(config.sender) + '/sendMail';
  const payload = {
    message: {
      subject: content.subject,
      body: { contentType: 'Text', content: content.text },
      toRecipients: [{ emailAddress: { address: config.to } }]
    },
    saveToSentItems: true
  };

  const sendResponse = await fetchImpl(sendUrl, {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + accessToken,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload),
    signal: signal
  });

  if (!sendResponse.ok) {
    return { ok: false, transport: 'graph', reason: 'graph_send_failed', status: sendResponse.status };
  }
  return { ok: true, transport: 'graph', to: config.to };
}

async function sendViaWebhook(config, content, alert, fetchImpl, signal) {
  const response = await fetchImpl(config.endpoint, {
    method: 'POST',
    headers: Object.assign(
      { 'Content-Type': 'application/json' },
      config.key ? { Authorization: 'Bearer ' + config.key } : {}
    ),
    body: JSON.stringify({
      to: config.to,
      subject: content.subject,
      text: content.text,
      event: alert.event,
      label: alert.label,
      id: alert.id
    }),
    signal: signal
  });

  if (!response.ok) {
    return { ok: false, transport: 'webhook', reason: 'alert_failed', status: response.status };
  }
  return { ok: true, transport: 'webhook', to: config.to };
}

/**
 * Raises one preview access alert. Best effort by design: the caller awaits it
 * with a short timeout and must never fail a login because mail failed.
 *
 * options.fetch     inject a fetch implementation (tests use this)
 * options.timeoutMs override the 4 second budget
 */
async function sendPreviewAccessAlert(alert, options) {
  const settings = options || {};
  const fetchImpl = typeof settings.fetch === 'function' ? settings.fetch : fetch;
  const timeoutMs = Number(settings.timeoutMs) > 0 ? Number(settings.timeoutMs) : ALERT_TIMEOUT_MS;
  const config = alertConfiguration();
  const subject = alertContent(alert || {});
  const transport = graphReady(config) ? 'graph' : config.endpoint ? 'webhook' : 'none';

  if (transport === 'none') {
    return { ok: false, transport: 'none', reason: 'alert_unconfigured' };
  }

  const controller = new AbortController();
  const timer = setTimeout(function () {
    controller.abort();
  }, timeoutMs);

  try {
    if (transport === 'graph') {
      return await sendViaGraph(config, subject, fetchImpl, controller.signal);
    }
    return await sendViaWebhook(config, subject, alert || {}, fetchImpl, controller.signal);
  } catch (error) {
    return {
      ok: false,
      transport: transport,
      reason: 'alert_failed',
      detail: String((error && error.message) || error)
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  deliver,
  isConfigured,
  configuration,
  alertConfiguration,
  alertContent,
  sendPreviewAccessAlert
};
