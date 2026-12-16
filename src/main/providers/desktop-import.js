'use strict';
/**
 * One-click sign-in: copy the claude.ai session from the Claude Desktop app
 * (an Electron/Chromium app) into our own private session partition.
 *
 * Chromium on Windows stores cookies in an SQLite DB, encrypted with
 * AES-256-GCM using a key that is itself protected with DPAPI (bound to the
 * current Windows user). We only ever read the claude.ai cookies, and the
 * values never leave this process.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

function appDataDir() {
  return process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
}

function candidateProfiles() {
  const base = appDataDir();
  const roots = ['Claude', 'Claude-3p', 'AnthropicClaude'].map((n) => path.join(base, n));
  // Microsoft Store (MSIX) installs keep their data in the package's LocalCache.
  const pkgs = path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'Packages');
  try {
    for (const d of fs.readdirSync(pkgs)) {
      if (!/^(Claude|AnthropicClaude|Anthropic\.Claude)_/i.test(d)) continue;
      for (const sub of [['LocalCache', 'Roaming', 'Claude'], ['LocalCache', 'Local', 'Claude'], ['LocalState']]) roots.push(path.join(pkgs, d, ...sub));
    }
  } catch { /* no packages dir */ }
  const out = [];
  for (const root of roots) {
    if (!fs.existsSync(root)) continue;
    const localState = path.join(root, 'Local State');
    const dbs = [path.join(root, 'Network', 'Cookies'), path.join(root, 'Cookies')];
    const parts = path.join(root, 'Partitions');
    try {
      for (const p of fs.readdirSync(parts)) dbs.push(path.join(parts, p, 'Network', 'Cookies'));
    } catch { /* none */ }
    for (const db of dbs) if (fs.existsSync(db)) out.push({ root, localState, db });
  }
  return out;
}

function dpapiUnprotect(data) {
  const koffi = require('koffi');
  const crypt32 = koffi.load('crypt32.dll');
  const kernel32 = koffi.load('kernel32.dll');
  const BLOB = koffi.struct('AQM_DATA_BLOB', { cbData: 'uint32_t', pbData: 'void *' });
  const CryptUnprotectData = crypt32.func(
    'int __stdcall CryptUnprotectData(AQM_DATA_BLOB *pIn, void *desc, void *entropy, void *reserved, void *prompt, uint32_t flags, _Out_ AQM_DATA_BLOB *pOut)',
  );
  const LocalFree = kernel32.func('void * __stdcall LocalFree(void *mem)');
  const inPtr = koffi.alloc('uint8_t', data.length);
  try {
    koffi.encode(inPtr, 'uint8_t', Array.from(data), data.length);
    const out = {};
    const ok = CryptUnprotectData({ cbData: data.length, pbData: inPtr }, null, null, null, null, 0, out);
    if (!ok) throw new Error('DPAPI decryption failed');
    const bytes = koffi.decode(out.pbData, 'uint8_t', out.cbData);
    LocalFree(out.pbData);
    return Buffer.from(bytes);
  } finally {
    koffi.free(inPtr);
  }
}

function masterKey(localStatePath) {
  const j = JSON.parse(fs.readFileSync(localStatePath, 'utf8'));
  const enc = j && j.os_crypt && j.os_crypt.encrypted_key;
  if (!enc) throw new Error('No encryption key in Local State');
  const raw = Buffer.from(enc, 'base64');
  if (raw.subarray(0, 5).toString() !== 'DPAPI') throw new Error('Unsupported key format');
  return dpapiUnprotect(raw.subarray(5));
}

function decryptValue(enc, key, dbVersion, hostKey) {
  if (!enc || enc.length === 0) return null;
  const prefix = enc.subarray(0, 3).toString();
  if (prefix !== 'v10' && prefix !== 'v11') return null; // v20 (app-bound) unsupported
  const nonce = enc.subarray(3, 15);
  const tag = enc.subarray(enc.length - 16);
  const body = enc.subarray(15, enc.length - 16);
  const d = crypto.createDecipheriv('aes-256-gcm', key, nonce);
  d.setAuthTag(tag);
  let plain = Buffer.concat([d.update(body), d.final()]);
  // Chromium >= 130 (DB version 24) prefixes SHA-256(host_key).
  if (dbVersion >= 24 && plain.length >= 32) {
    const h = crypto.createHash('sha256').update(hostKey).digest();
    if (plain.subarray(0, 32).equals(h)) plain = plain.subarray(32);
  }
  return plain.toString('utf8');
}

function readCookies(dbFile) {
  const { DatabaseSync } = require('node:sqlite');
  const tmp = path.join(os.tmpdir(), `aqm-cookies-${process.pid}-${Date.now()}.db`);
  try {
    fs.copyFileSync(dbFile, tmp);
  } catch (err) {
    const e = new Error('Cookie database is locked — quit Claude Desktop (tray → Quit) and try again');
    e.code = 'locked';
    throw e;
  }
  try {
    const db = new DatabaseSync(tmp, { readOnly: true });
    let version = 0;
    try { version = Number(db.prepare("SELECT value FROM meta WHERE key='version'").get().value) || 0; } catch { /* old */ }
    const rows = db
      .prepare("SELECT host_key, name, value, encrypted_value, path, expires_utc, is_secure, is_httponly, samesite FROM cookies WHERE host_key LIKE '%claude.ai'")
      .all();
    db.close();
    return { version, rows };
  } finally {
    try { fs.unlinkSync(tmp); } catch { /* ignore */ }
  }
}

/** Chromium time (µs since 1601-01-01) → unix seconds. */
function chromeTimeToUnix(t) {
  const n = Number(t);
  if (!n) return undefined;
  return Math.floor(n / 1e6 - 11644473600);
}

/**
 * Import claude.ai cookies from Claude Desktop into the given Electron session.
 * @returns {Promise<{imported:number, source:string}>}
 */
async function importClaudeDesktopSession(ses) {
  if (process.platform !== 'win32') throw new Error('Only supported on Windows');
  const profiles = candidateProfiles();
  if (!profiles.length) throw Object.assign(new Error('Claude Desktop app data not found'), { code: 'notfound' });
  let lastErr = null;
  for (const p of profiles) {
    try {
      const key = masterKey(p.localState);
      const { version, rows } = readCookies(p.db);
      const cookies = [];
      for (const r of rows) {
        const enc = r.encrypted_value ? Buffer.from(r.encrypted_value) : null;
        const value = r.value || decryptValue(enc, key, version, r.host_key);
        if (value == null) continue;
        cookies.push({ ...r, value });
      }
      if (!cookies.some((c) => c.name === 'sessionKey')) { lastErr = new Error('No claude.ai sign-in found in Claude Desktop'); continue; }
      let n = 0;
      for (const c of cookies) {
        const host = String(c.host_key).replace(/^\./, '');
        const exp = chromeTimeToUnix(c.expires_utc);
        try {
          await ses.cookies.set({
            url: `https://${host}${c.path || '/'}`,
            name: c.name,
            value: c.value,
            domain: c.host_key.startsWith('.') ? c.host_key : undefined,
            path: c.path || '/',
            secure: Boolean(c.is_secure),
            httpOnly: Boolean(c.is_httponly),
            expirationDate: exp && exp > Date.now() / 1000 ? exp : undefined,
            sameSite: c.samesite === 2 ? 'strict' : c.samesite === 1 ? 'lax' : 'no_restriction',
          });
          n++;
        } catch { /* skip odd cookie */ }
      }
      await ses.cookies.flushStore();
      return { imported: n, source: p.db };
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr || new Error('Import failed');
}

/** Parse a pasted "Cookie:" header or a bare value and store it. */
async function importCookieString(ses, origin, input, defaultName) {
  let s = String(input || '').trim().replace(/^cookie:\s*/i, '');
  if (!s) throw new Error('Empty value');
  const pairs = [];
  if (s.includes('=')) {
    for (const part of s.split(';')) {
      const i = part.indexOf('=');
      if (i <= 0) continue;
      pairs.push([part.slice(0, i).trim(), part.slice(i + 1).trim()]);
    }
  } else {
    pairs.push([defaultName, s]);
  }
  const host = new URL(origin).hostname;
  for (const [name, value] of pairs) {
    if (!name || /[\s;,]/.test(name)) continue;
    await ses.cookies.set({
      url: origin, name, value, domain: '.' + host, path: '/', secure: true,
      httpOnly: name.toLowerCase().includes('session'), sameSite: 'lax',
      expirationDate: Math.floor(Date.now() / 1000) + 30 * 86400,
    });
  }
  await ses.cookies.flushStore();
  return pairs.length;
}

module.exports = { importClaudeDesktopSession, importCookieString, candidateProfiles };
