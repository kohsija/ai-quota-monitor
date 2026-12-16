'use strict';
/**
 * Network helpers built on Electron's Chromium network stack, so requests
 * carry the same TLS fingerprint, cookies and user-agent as the login
 * window. If Cloudflare still answers with a challenge page, we fall back to
 * loading the URL inside a hidden BrowserWindow (the challenge solves itself
 * in a real renderer) and read the JSON out of the page.
 */
const { BrowserWindow, session, net } = require('electron');
const { looksLikeCloudflare } = require('./parse');

const CHROME_MAJOR = (process.versions.chrome || '140').split('.')[0];
const CHROME_UA =
  `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${CHROME_MAJOR}.0.0.0 Safari/537.36`;

class HttpError extends Error {
  constructor(message, { status = 0, code = 'http', body = '' } = {}) {
    super(message);
    this.status = status;
    this.code = code; // http | auth | cloudflare | network | parse | timeout
    this.body = String(body || '').slice(0, 500);
  }
}

function getSession(partition) {
  const ses = session.fromPartition(partition);
  if (!ses.__aqmConfigured) {
    ses.setUserAgent(CHROME_UA, 'en-US,en;q=0.9,th;q=0.8');
    ses.__aqmConfigured = true;
  }
  return ses;
}

function withTimeout(promise, ms, label) {
  let t;
  const timeout = new Promise((_, rej) => {
    t = setTimeout(() => rej(new HttpError(`${label || 'request'} timed out`, { code: 'timeout' })), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(t));
}

/**
 * GET/POST JSON through a session (cookies attached automatically) or through
 * the default net stack (for bearer-token requests).
 */
async function requestJson(url, { partition = null, method = 'GET', headers = {}, body = undefined, timeoutMs = 20000 } = {}) {
  const fetcher = partition ? getSession(partition).fetch.bind(getSession(partition)) : net.fetch.bind(net);
  const h = {
    Accept: 'application/json, text/plain, */*',
    'Accept-Language': 'en-US,en;q=0.9',
    'User-Agent': CHROME_UA,
    ...headers,
  };
  let res;
  try {
    res = await withTimeout(
      fetcher(url, {
        method,
        headers: h,
        body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
        cache: 'no-store',
        credentials: partition ? 'include' : 'omit',
        redirect: 'follow',
      }),
      timeoutMs,
      new URL(url).pathname,
    );
  } catch (err) {
    if (err instanceof HttpError) throw err;
    throw new HttpError(err && err.message ? err.message : 'network error', { code: 'network' });
  }
  const text = await res.text().catch(() => '');
  if (looksLikeCloudflare(res.status, text)) {
    throw new HttpError('Cloudflare challenge', { status: res.status, code: 'cloudflare', body: text });
  }
  if (res.status === 401 || res.status === 403) {
    throw new HttpError(`HTTP ${res.status}`, { status: res.status, code: 'auth', body: text });
  }
  if (res.status === 429) {
    throw new HttpError('Rate limited (HTTP 429)', { status: 429, code: 'ratelimit', body: text });
  }
  if (!res.ok) throw new HttpError(`HTTP ${res.status}`, { status: res.status, code: 'http', body: text });
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError('Unexpected non-JSON response', { status: res.status, code: 'parse', body: text });
  }
}

/**
 * Load a JSON URL in a hidden window that shares the partition. Used as a
 * Cloudflare-proof fallback. Optionally runs an in-page fetch for a second
 * URL (same-origin) once the challenge is cleared.
 */
async function browserJson(partition, url, { timeoutMs = 30000 } = {}) {
  getSession(partition);
  const win = new BrowserWindow({
    show: false,
    width: 900,
    height: 700,
    webPreferences: { partition, sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: true, images: false },
  });
  win.webContents.setAudioMuted(true);
  try {
    const deadline = Date.now() + timeoutMs;
    await win.loadURL(url, { userAgent: CHROME_UA }).catch(() => {});
    while (Date.now() < deadline) {
      const text = await win.webContents
        .executeJavaScript('document.body ? document.body.innerText : ""', true)
        .catch(() => '');
      const t = String(text || '').trim();
      if (t.startsWith('{') || t.startsWith('[')) {
        try { return JSON.parse(t); } catch { /* keep waiting */ }
      }
      const title = win.webContents.getTitle();
      if (!/just a moment|attention required|checking/i.test(title) && t && !/cloudflare|verify you are human/i.test(t)) {
        // Not a challenge and not JSON: probably a login redirect or an error.
        if (/login|sign in|log in/i.test(t.slice(0, 500)) || /\/login/.test(win.webContents.getURL())) {
          throw new HttpError('Not signed in', { code: 'auth' });
        }
        throw new HttpError('Unexpected page instead of JSON', { code: 'parse', body: t });
      }
      await new Promise((r) => setTimeout(r, 700));
    }
    throw new HttpError('Cloudflare check did not finish (open the login window once)', { code: 'cloudflare' });
  } finally {
    if (!win.isDestroyed()) win.destroy();
  }
}

/** requestJson with automatic hidden-window fallback for Cloudflare. */
async function sessionJson(partition, url, opts = {}) {
  try {
    return await requestJson(url, { ...opts, partition });
  } catch (err) {
    if (err.code === 'cloudflare' && (!opts.method || opts.method === 'GET')) {
      return browserJson(partition, url, opts);
    }
    throw err;
  }
}

module.exports = { requestJson, browserJson, sessionJson, getSession, HttpError, CHROME_UA };
