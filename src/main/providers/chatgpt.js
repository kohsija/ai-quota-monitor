'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { requestJson, sessionJson, getSession, HttpError } = require('./http');
const { parseChatGPTUsage, parseChatGPTFeatureLimits, decodeJwtPayload } = require('./parse');

const PARTITION = 'persist:chatgpt';
const ORIGIN = 'https://chatgpt.com';
const USAGE_URL = `${ORIGIN}/backend-api/wham/usage`;

function codexHome() {
  return process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
}

function readCodexAuth() {
  const candidates = [path.join(codexHome(), 'auth.json')];
  if (!process.env.CODEX_HOME) candidates.push(path.join(os.homedir(), '.config', 'codex', 'auth.json'));
  for (const p of candidates) {
    try {
      const j = JSON.parse(fs.readFileSync(p, 'utf8'));
      const t = j && j.tokens;
      if (t && t.access_token) {
        const claims = decodeJwtPayload(t.access_token) || {};
        const idClaims = decodeJwtPayload(t.id_token) || {};
        const authClaims = idClaims['https://api.openai.com/auth'] || claims['https://api.openai.com/auth'] || {};
        const profile = claims['https://api.openai.com/profile'] || {};
        return {
          token: t.access_token,
          accountId: t.account_id || authClaims.chatgpt_account_id || null,
          expiresAt: claims.exp ? claims.exp * 1000 : null,
          email: idClaims.email || profile.email || null,
          plan: authClaims.chatgpt_plan_type || null,
          file: p,
        };
      }
    } catch { /* not present */ }
  }
  return null;
}

async function hasWebSession() {
  const ses = getSession(PARTITION);
  const all = await ses.cookies.get({ url: ORIGIN }).catch(() => []);
  return all.some((c) => c.name.startsWith('__Secure-next-auth.session-token'));
}

async function fetchFeatureLimits(token, accountId) {
  try {
    const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Origin: ORIGIN, Referer: ORIGIN + '/' };
    if (accountId) headers['chatgpt-account-id'] = accountId;
    const body = await requestJson(`${ORIGIN}/backend-api/conversation/init`, {
      partition: PARTITION,
      method: 'POST',
      headers,
      body: { gizmo_id: null, requested_default_model: null, conversation_id: null, timezone_offset_min: new Date().getTimezoneOffset() },
      timeoutMs: 10000,
    });
    return parseChatGPTFeatureLimits(body);
  } catch {
    return [];
  }
}

async function fetchViaWeb({ featureLimits = true } = {}) {
  if (!(await hasWebSession())) throw new HttpError('Not signed in to chatgpt.com', { code: 'auth' });
  const s = await sessionJson(PARTITION, `${ORIGIN}/api/auth/session`);
  if (!s || !s.accessToken) throw new HttpError('ChatGPT session expired — sign in again', { code: 'auth' });
  const accountId = (s.account && (s.account.id || s.account.account_id)) || null;
  const headers = { Authorization: `Bearer ${s.accessToken}`, Origin: ORIGIN, Referer: ORIGIN + '/codex' };
  if (accountId) headers['chatgpt-account-id'] = accountId;
  const usage = await requestJson(USAGE_URL, { partition: PARTITION, headers });
  const parsed = parseChatGPTUsage(usage);
  if (featureLimits) parsed.extras.push(...(await fetchFeatureLimits(s.accessToken, accountId)));
  const plan = parsed.plan || (s.account && s.account.planType ? String(s.account.planType) : null);
  return { ...parsed, plan: plan ? cap(plan) : null, account: (s.user && s.user.email) || null, source: 'web' };
}

async function fetchViaCodex({ featureLimits = true } = {}) {
  const auth = readCodexAuth();
  if (!auth) throw new HttpError('Codex sign-in (auth.json) not found', { code: 'nocreds' });
  if (auth.expiresAt && auth.expiresAt < Date.now() + 30_000) {
    throw new HttpError('Codex token expired — run Codex once to refresh it', { code: 'auth' });
  }
  const headers = {
    Authorization: `Bearer ${auth.token}`,
    'User-Agent': 'codex_cli_rs/0.80.0 (Windows 10.0; x86_64)',
    originator: 'codex_cli_rs',
  };
  if (auth.accountId) headers['chatgpt-account-id'] = auth.accountId;
  const usage = await requestJson(USAGE_URL, { headers });
  const parsed = parseChatGPTUsage(usage);
  if (featureLimits && (await hasWebSession())) {
    parsed.extras.push(...(await fetchFeatureLimits(auth.token, auth.accountId)));
  }
  const plan = parsed.plan || auth.plan;
  return { ...parsed, plan: plan ? cap(plan) : null, account: parsed.email || auth.email, source: 'codex' };
}

function cap(s) {
  s = String(s);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** @param {'auto'|'codex'|'web'} mode */
async function fetchChatGPT(mode = 'auto', opts = {}) {
  if (mode === 'web') return fetchViaWeb(opts);
  if (mode === 'codex') return fetchViaCodex(opts);
  const errors = [];
  if (await hasWebSession()) {
    try { return await fetchViaWeb(opts); } catch (e) { errors.push(e); if (e.code === 'network' || e.code === 'timeout') throw e; }
  }
  if (readCodexAuth()) {
    try { return await fetchViaCodex(opts); } catch (e) { errors.push(e); }
  }
  if (errors.length) throw errors[0];
  throw new HttpError('Sign in to ChatGPT to start monitoring', { code: 'auth' });
}

async function signOutChatGPT() {
  const ses = getSession(PARTITION);
  await ses.clearStorageData();
  await ses.clearCache();
}

module.exports = { fetchChatGPT, signOutChatGPT, hasWebSession, readCodexAuth, PARTITION, ORIGIN };
