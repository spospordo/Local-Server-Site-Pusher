const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { DOMAINS } = require('./ai-tools');

function createAgentAccessStore({ configDir, now = Date.now }) {
  const file = path.join(configDir, 'ai-agent-access.json');
  const domainIds = Object.keys(DOMAINS);
  const defaults = () => ({
    enabled: false,
    domains: Object.fromEntries(domainIds.map(id => [id, false])),
    tokenHash: null,
    tokenCreatedAt: null
  });
  let settings = defaults();
  let lastUsedAt = null;
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
      settings.enabled = saved.enabled === true;
      for (const id of domainIds) settings.domains[id] = saved.domains?.[id] === true;
      if (typeof saved.tokenHash === 'string' && /^[a-f0-9]{64}$/.test(saved.tokenHash)) {
        settings.tokenHash = saved.tokenHash;
        settings.tokenCreatedAt = typeof saved.tokenCreatedAt === 'string' ? saved.tokenCreatedAt : null;
      }
    }
  } catch (_) {
    settings = defaults();
  }

  function save(next) {
    const temp = `${file}.tmp`;
    let fd;
    let opened = false;
    try {
      fd = fs.openSync(temp, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | (fs.constants.O_NOFOLLOW || 0), 0o600);
      opened = true;
      fs.fchmodSync(fd, 0o600);
      fs.writeFileSync(fd, JSON.stringify(next, null, 2));
      fs.closeSync(fd);
      fd = undefined;
      fs.renameSync(temp, file);
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
      if (opened) {
        try { fs.unlinkSync(temp); } catch (err) { if (err.code !== 'ENOENT') throw err; }
      }
    }
    settings = next;
  }

  function getSettings() {
    return {
      enabled: settings.enabled, domains: { ...settings.domains },
      hasToken: settings.tokenHash !== null, tokenCreatedAt: settings.tokenCreatedAt, lastUsedAt
    };
  }

  function update(input = {}) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      return { success: false, error: 'settings must be an object' };
    }
    const { enabled, domains } = input;
    if (enabled !== undefined && typeof enabled !== 'boolean') return { success: false, error: 'enabled must be a boolean' };
    if (domains !== undefined && (typeof domains !== 'object' || domains === null || Array.isArray(domains))) {
      return { success: false, error: 'domains must be an object of domain id to boolean' };
    }
    for (const [id, value] of Object.entries(domains || {})) {
      if (!Object.hasOwn(DOMAINS, id)) return { success: false, error: `Unknown data domain: ${id}` };
      if (typeof value !== 'boolean') return { success: false, error: `Domain ${id} must be a boolean` };
    }
    save({ ...settings, enabled: enabled === undefined ? settings.enabled : enabled, domains: { ...settings.domains, ...(domains || {}) } });
    return { success: true };
  }

  function generateToken() {
    const token = 'lssp_mcp_' + crypto.randomBytes(32).toString('base64url');
    const tokenCreatedAt = new Date(now()).toISOString();
    save({ ...settings, tokenHash: crypto.createHash('sha256').update(token).digest('hex'), tokenCreatedAt });
    return { token, tokenCreatedAt };
  }

  function revokeToken() {
    save({ ...settings, tokenHash: null, tokenCreatedAt: null });
  }

  function checkAccess(token) {
    if (!settings.enabled) return { ok: false, status: 403, reason: 'disabled', message: 'AI agent access is disabled.' };
    if (!settings.tokenHash) return { ok: false, status: 403, reason: 'no_token', message: 'No AI agent token has been generated.' };
    if (!token || typeof token !== 'string') return { ok: false, status: 401, reason: 'missing_token', message: 'A bearer token is required.' };
    const digest = crypto.createHash('sha256').update(token).digest();
    if (!crypto.timingSafeEqual(digest, Buffer.from(settings.tokenHash, 'hex'))) {
      return { ok: false, status: 401, reason: 'invalid_token', message: 'Invalid bearer token.' };
    }
    return { ok: true };
  }

  return {
    getSettings, update, generateToken, revokeToken, checkAccess,
    enabledDomains: () => settings.enabled ? domainIds.filter(id => settings.domains[id]) : [],
    markUsed: () => { lastUsedAt = new Date(now()).toISOString(); }
  };
}

module.exports = { createAgentAccessStore };
