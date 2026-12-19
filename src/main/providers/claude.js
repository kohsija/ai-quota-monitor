'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { requestJson, sessionJson, getSession, HttpError } = require('./http');
const { parseClaudeUsage, pickClaudeOrg, claudePlanFromOrg } = require('./parse');

const PARTITION = 'persist:claude';
const ORIGIN = 'https://claude.ai';

function claudeCodeCredentialPaths() {
  const list = [];
  if (process.env.CLAUDE_CONFIG_DIR) list.push(path.join(process.env.CLAUDE_CONFIG_DIR, '.credentials.json'));
  list.push(path.join(os.homedir(), '.claude', '.credentials.json'));
  return list;
}

function credFromJson(j, file) {
  const o = j && (j.claudeAiOauth || j.claude_ai_oauth);
  if (!o || !o.accessToken) return null;
  return {
    token: o.accessToken,
    expiresAt: Number(o.expiresAt) || null,
    plan: o.subscriptionType ? String(o.subscriptionType) : null,
    scopes: Array.isArray(o.scopes) ? o.scopes : null,
    file,
  };
}

function readClaudeCodeToken() {
  for (const p of claudeCodeCredentialPaths()) {
    try {
      const c = credFromJson(JSON.parse(fs.readFileSync(p, 'utf8')), p);
      if (c) return c;
    } catch { /* not present */ }
  }
  return macKeychain.cred;
}

// On macOS Claude Code keeps its sign-in in the login Keychain ("Claude Code-credentials")
// instead of ~/.claude/.credentials.json. Read it (read-only) with the system `security`
// tool; macOS asks the user once to allow it. Only tried when Claude Code is installed.
const macKeychain = { cred: null, at: 0, pending: null };
function refreshMacKeychain({ force = false } = {}) {
  if (process.platform !== 'darwin') return Promise.resolve(null);
  if (!fs.existsSync(path.join(os.homedir(), '.claude'))) return Promise.resolve(null);
  const fresh = macKeychain.cred && (!macKeychain.cred.expiresAt || macKeychain.cred.expiresAt > Date.now() + 60_000);
  if (!force && (fresh || Date.now() - macKeychain.at < 5 * 60_000)) return Promise.resolve(macKeychain.cred);
  if (macKeychain.pending) return macKeychain.pending;
  macKeychain.pending = new Promise((resolve) => {
    require('child_process').execFile('/usr/bin/security',
      ['find-generic-password', '-s', 'Claude Code-credentials', '-w'],
      { timeout: 60_000, maxBuffer: 1 << 20 },
      (err, stdout) => {
        macKeychain.at = Date.now();
        macKeychain.pending = null;
        if (!err) {
          try { macKeychain.cred = credFromJson(JSON.parse(String(stdout).trim()), 'macOS Keychain'); } catch { macKeychain.cred = null; }
        }
        resolve(macKeychain.cred);
      });
  });
  return macKeychain.pending;
}

async function hasWebSession() {
  const cookies = await getSession(PARTITION).cookies.get({ url: ORIGIN, name: 'sessionKey' }).catch(() => []);
  return cookies.length > 0;
}

let cachedOrg = null; // { uuid, name, plan, at }

async function fetchViaWeb() {
  if (!(await hasWebSession())) throw new HttpError('Not signed in to claude.ai', { code: 'auth' });
  if (!cachedOrg || Date.now() - cachedOrg.at > 6 * 3600_000) {
    const orgs = await sessionJson(PARTITION, `${ORIGIN}/api/organizations`);
    const org = pickClaudeOrg(orgs);
    if (!org) throw new HttpError('No Claude organization found for this account', { code: 'auth' });
    cachedOrg = { uuid: org.uuid, name: org.name || null, plan: claudePlanFromOrg(org), at: Date.now() };
  }
  let usage;
  try {
    usage = await sessionJson(PARTITION, `${ORIGIN}/api/organizations/${cachedOrg.uuid}/usage`);
  } catch (err) {
    if (err.code === 'auth' || err.status === 404) cachedOrg = null; // org may have changed
    throw err;
  }
  let email = null;
  try {
    const acct = await sessionJson(PARTITION, `${ORIGIN}/api/account`, { timeoutMs: 8000 });
    email = acct && (acct.email_address || acct.email) ? String(acct.email_address || acct.email) : null;
  } catch { /* optional */ }
  const parsed = parseClaudeUsage(usage);
  return { ...parsed, plan: cachedOrg.plan, account: email || cachedOrg.name, source: 'web' };
}

async function fetchViaClaudeCode() {
  await refreshMacKeychain();
  const cred = readClaudeCodeToken();
  if (!cred) throw new HttpError('Claude Code credentials not found', { code: 'nocreds' });
  if (cred.expiresAt && cred.expiresAt < Date.now() + 30_000) {
    throw new HttpError('Claude Code token expired — open Claude Code once to refresh it', { code: 'auth' });
  }
  const usage = await requestJson('https://api.anthropic.com/api/oauth/usage', {
    headers: {
      Authorization: `Bearer ${cred.token}`,
      'anthropic-beta': 'oauth-2025-04-20',
      'User-Agent': 'claude-cli/2.1.0 (external, cli)',
      'Content-Type': 'application/json',
    },
  });
  const parsed = parseClaudeUsage(usage);
  const plan = cred.plan ? cred.plan.charAt(0).toUpperCase() + cred.plan.slice(1) : null;
  return { ...parsed, plan, account: null, source: 'claude-code' };
}

/**
 * @param {'auto'|'web'|'claude-code'} mode
 */
async function fetchClaude(mode = 'auto') {
  if (mode === 'web') return fetchViaWeb();
  if (mode === 'claude-code') return fetchViaClaudeCode();
  // auto: prefer whichever is available; fall through on auth problems.
  const errors = [];
  if (await hasWebSession()) {
    try { return await fetchViaWeb(); } catch (e) { errors.push(e); if (e.code === 'network' || e.code === 'timeout') throw e; }
  }
  await refreshMacKeychain();
  const cred = readClaudeCodeToken();
  if (cred) {
    try { return await fetchViaClaudeCode(); } catch (e) { errors.push(e); }
  }
  if (errors.length) throw errors[0];
  throw new HttpError('Sign in to Claude to start monitoring', { code: 'auth' });
}

async function signOutClaude() {
  cachedOrg = null;
  const ses = getSession(PARTITION);
  await ses.clearStorageData();
  await ses.clearCache();
}

function resetClaudeCache() { cachedOrg = null; }

module.exports = { fetchClaude, signOutClaude, hasWebSession, readClaudeCodeToken, refreshMacKeychain, resetClaudeCache, PARTITION, ORIGIN };
