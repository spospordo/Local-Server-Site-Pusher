/**
 * Webhooks Module
 * 
 * Handles webhook configuration storage and management
 * for triggering external integrations from the dashboard.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const dns = require('dns');
const https = require('https');
const net = require('net');
const axios = require('axios');
const logger = require('./logger');
const { isLocalNetworkAddress } = require('./ai-mcp');

const CONFIG_DIR = path.join(__dirname, '..', 'config');
const WEBHOOKS_FILE = path.join(CONFIG_DIR, 'webhooks-config.json.enc');
const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'default-webhook-key-change-in-production';
const SEED_MARKER_FILE = path.join(CONFIG_DIR, '.webhooks-redeploy-seeded');
const REDEPLOY_WEBHOOK_NAME = 'Redeploy LSSP';

const CERTIFICATE_ERROR_CODES = new Set([
  'DEPTH_ZERO_SELF_SIGNED_CERT', 'SELF_SIGNED_CERT_IN_CHAIN', 'UNABLE_TO_VERIFY_LEAF_SIGNATURE',
  'UNABLE_TO_GET_ISSUER_CERT', 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY', 'CERT_UNTRUSTED',
  'CERT_HAS_EXPIRED', 'CERT_NOT_YET_VALID', 'ERR_TLS_CERT_ALTNAME_INVALID'
]);

/**
 * Encrypt data using AES-256-CBC
 */
function encrypt(text) {
  const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  let encrypted = cipher.update(text, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  return iv.toString('hex') + ':' + encrypted;
}

/**
 * Decrypt data using AES-256-CBC
 */
function decrypt(text) {
  const key = crypto.scryptSync(ENCRYPTION_KEY, 'salt', 32);
  const parts = text.split(':');
  const iv = Buffer.from(parts.shift(), 'hex');
  const encryptedText = Buffer.from(parts.join(':'), 'hex');
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  let decrypted = decipher.update(encryptedText, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

/**
 * Read webhooks from encrypted file, throwing if it cannot be decrypted
 */
function readWebhooks() {
  if (!fs.existsSync(WEBHOOKS_FILE)) {
    return [];
  }
  return JSON.parse(decrypt(fs.readFileSync(WEBHOOKS_FILE, 'utf8')));
}

/**
 * Load webhooks from encrypted file
 */
function loadWebhooks() {
  try {
    const webhooks = readWebhooks();
    
    logger.log('Loaded webhooks from encrypted storage', 'WEBHOOKS');
    return webhooks;
  } catch (error) {
    logger.error(`Failed to load webhooks: ${error.message}`, 'WEBHOOKS');
    return [];
  }
}

/**
 * Save webhooks to encrypted file
 */
function saveWebhooks(webhooks) {
  try {
    // Ensure config directory exists
    if (!fs.existsSync(CONFIG_DIR)) {
      fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
    
    const jsonData = JSON.stringify(webhooks, null, 2);
    const encryptedData = encrypt(jsonData);
    fs.writeFileSync(WEBHOOKS_FILE, encryptedData, 'utf8');
    
    logger.log(`Saved ${webhooks.length} webhooks to encrypted storage`, 'WEBHOOKS');
    return true;
  } catch (error) {
    logger.error(`Failed to save webhooks: ${error.message}`, 'WEBHOOKS');
    return false;
  }
}

/**
 * Get all webhooks
 */
function getAllWebhooks() {
  return loadWebhooks();
}

/**
 * Get webhook by ID
 */
function getWebhookById(id) {
  const webhooks = loadWebhooks();
  return webhooks.find(webhook => webhook.id === id);
}

/**
 * Add or update a webhook
 */
function saveWebhook(webhookData) {
  try {
    const webhooks = loadWebhooks();
    
    // Validate webhook data
    if (!webhookData.name || !webhookData.url) {
      throw new Error('Webhook name and URL are required');
    }
    
    // Validate URL format
    parseWebhookUrl(webhookData.url);
    
    if (webhookData.id) {
      // Update existing webhook
      const index = webhooks.findIndex(w => w.id === webhookData.id);
      if (index !== -1) {
        webhooks[index] = {
          ...webhooks[index],
          name: webhookData.name,
          url: webhookData.url,
          highImpact: webhookData.highImpact || false,
          insecure: webhookData.insecure === true,
          updatedAt: new Date().toISOString()
        };
        logger.log(`Updated webhook: ${webhookData.name} (${webhookData.id})`, 'WEBHOOKS');
      } else {
        throw new Error('Webhook not found');
      }
    } else {
      // Create new webhook
      const newWebhook = {
        id: crypto.randomBytes(8).toString('hex'),
        name: webhookData.name,
        url: webhookData.url,
        highImpact: webhookData.highImpact || false,
        insecure: webhookData.insecure === true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      webhooks.push(newWebhook);
      logger.log(`Created new webhook: ${newWebhook.name} (${newWebhook.id})`, 'WEBHOOKS');
    }
    
    saveWebhooks(webhooks);
    return { success: true };
  } catch (error) {
    logger.error(`Failed to save webhook: ${error.message}`, 'WEBHOOKS');
    return { success: false, error: error.message };
  }
}

/**
 * Delete a webhook
 */
function deleteWebhook(id) {
  try {
    const webhooks = loadWebhooks();
    const index = webhooks.findIndex(w => w.id === id);
    
    if (index === -1) {
      throw new Error('Webhook not found');
    }
    
    const deletedWebhook = webhooks[index];
    webhooks.splice(index, 1);
    saveWebhooks(webhooks);
    
    logger.log(`Deleted webhook: ${deletedWebhook.name} (${id})`, 'WEBHOOKS');
    return { success: true };
  } catch (error) {
    logger.error(`Failed to delete webhook: ${error.message}`, 'WEBHOOKS');
    return { success: false, error: error.message };
  }
}

/**
 * Add the "Redeploy LSSP" entry once, with no URL, for the operator to fill in.
 * A marker file keeps it from coming back after being deleted.
 */
function seedRedeployWebhook() {
  try {
    if (fs.existsSync(SEED_MARKER_FILE)) {
      return;
    }
    
    // Throws rather than overwriting a file that cannot be decrypted
    const webhooks = readWebhooks();
    if (!webhooks.some(w => w.name === REDEPLOY_WEBHOOK_NAME)) {
      webhooks.push({
        id: crypto.randomBytes(8).toString('hex'),
        name: REDEPLOY_WEBHOOK_NAME,
        url: '',
        highImpact: true,
        insecure: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      });
      if (!saveWebhooks(webhooks)) {
        return;
      }
    }
    
    fs.mkdirSync(CONFIG_DIR, { recursive: true });
    fs.writeFileSync(SEED_MARKER_FILE, new Date().toISOString(), 'utf8');
  } catch (error) {
    logger.error(`Failed to seed redeploy webhook: ${error.message}`, 'WEBHOOKS');
  }
}

/**
 * Parse a webhook URL, allowing only http and https
 */
function parseWebhookUrl(url) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch (e) {
    throw new Error('Invalid webhook URL format');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Webhook URL must use http or https');
  }
  return parsed;
}

function insecureTargetError() {
  return Object.assign(
    new Error('Self-signed certificates are only allowed for loopback or LAN targets'),
    { code: 'ERR_INSECURE_PUBLIC_TARGET' }
  );
}

/**
 * DNS lookup that only resolves to loopback/LAN addresses. Used on the
 * connection itself so the checked address is the one connected to.
 */
function localOnlyLookup(hostname, options, callback) {
  dns.lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error);
    if (!addresses.every(entry => isLocalNetworkAddress(entry.address))) {
      return callback(insecureTargetError());
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
}

/**
 * Extra axios options for webhooks that skip certificate verification
 */
function insecureRequestOptions(url) {
  // IP literals skip DNS lookup, so check them here
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (net.isIP(host) && !isLocalNetworkAddress(host)) {
    throw insecureTargetError();
  }
  return {
    httpsAgent: new https.Agent({ rejectUnauthorized: false, lookup: localOnlyLookup }),
    // A redirect or proxy could take the unverified request off the LAN
    maxRedirects: 0,
    proxy: false
  };
}

/**
 * Turn a request error into a short, specific message for the UI
 */
function describeTriggerError(error) {
  if (error.response) {
    return `HTTP ${error.response.status}: ${error.response.statusText}`;
  }
  const { code } = error;
  if (CERTIFICATE_ERROR_CODES.has(code)) {
    return `Certificate not trusted (${code}). For a self-signed local endpoint, enable "Allow self-signed certificate" on this webhook.`;
  }
  if (code === 'ECONNREFUSED') {
    return 'Connection refused (ECONNREFUSED). Check the port and that the service is running.';
  }
  if (code === 'ENOTFOUND' || code === 'EAI_AGAIN') {
    return `Host not found (${code}). Inside a container, try the host's LAN IP address.`;
  }
  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
    return `Request timeout (${code}). The action may still be running on the target.`;
  }
  return code && !error.message.includes(code) ? `${error.message} (${code})` : error.message;
}

/**
 * Trigger a webhook by sending a POST request
 */
async function triggerWebhook(id, payload = {}) {
  try {
    const webhook = getWebhookById(id);
    if (!webhook) {
      throw new Error('Webhook not found');
    }
    if (!webhook.url) {
      throw new Error('No URL configured. Edit this webhook and enter its URL.');
    }
    const url = parseWebhookUrl(webhook.url);
    
    logger.log(`Triggering webhook: ${webhook.name} (${id})`, 'WEBHOOKS');
    
    const triggerPayload = {
      triggeredAt: new Date().toISOString(),
      webhookId: id,
      webhookName: webhook.name,
      ...payload
    };
    
    const response = await axios.post(webhook.url, triggerPayload, {
      timeout: 10000,
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Local-Server-Site-Pusher/Webhook'
      },
      ...(webhook.insecure === true ? insecureRequestOptions(url) : {})
    });
    
    logger.log(`Webhook triggered successfully: ${webhook.name} - Status: ${response.status}`, 'WEBHOOKS');
    return {
      success: true,
      status: response.status,
      data: response.data
    };
  } catch (error) {
    const errorMessage = describeTriggerError(error);
    
    logger.error(`Failed to trigger webhook (${id}): ${errorMessage}`, 'WEBHOOKS');
    return {
      success: false,
      error: errorMessage,
      status: error.response?.status,
      code: error.code
    };
  }
}

module.exports = {
  getAllWebhooks,
  getWebhookById,
  saveWebhook,
  deleteWebhook,
  triggerWebhook,
  seedRedeployWebhook
};
