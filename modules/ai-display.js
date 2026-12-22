// AI Display items are intentionally nonpersistent. Only generated PNGs in this
// dedicated directory are owned by this service and may be removed.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const cheerio = require('cheerio');
const sharp = require('sharp');

const LIMITS = Object.freeze({ maxItems: 10, maxHtmlBytes: 32768, maxImageBytes: 512000,
  maxImageDimension: 2048, maxImagePixels: 4000000, maxTitleLength: 120,
  minTtlSeconds: 60, maxTtlSeconds: 86400, defaultTtlSeconds: 3600, writesPerMinute: 20 });
const STYLE_CLASSES = Object.freeze({
  card: 'rounded panel with padding and a subtle background',
  row: 'children side by side, wrapping',
  col: 'children stacked',
  'grid-2': 'two equal columns',
  center: 'centered text and children',
  title: 'large heading',
  subtitle: 'smaller heading',
  big: 'very large number or word',
  small: 'small text',
  muted: 'dimmed text',
  mono: 'monospace text',
  badge: 'small pill-shaped label',
  icon: 'large emoji or symbol',
  'accent-blue': 'blue left border on a card, blue text elsewhere',
  'accent-green': 'green left border on a card, green text elsewhere',
  'accent-amber': 'amber left border on a card, amber text elsewhere',
  'accent-red': 'red left border on a card, red text elsewhere',
  'accent-purple': 'purple left border on a card, purple text elsewhere'
});
const THEME_CSS = `.card{padding:1rem;border-radius:.65rem;background:#181818}
.theme-light .card{border-radius:15px;background:rgba(255,255,255,0.9);border:1px solid rgba(0,0,0,0.1);box-shadow:0 2px 10px rgba(0,0,0,0.1)}
.row{display:flex;flex-flow:row wrap;align-items:center;gap:.8rem}
.col{display:flex;flex-direction:column;gap:.3rem}
.grid-2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.8rem}
.center{text-align:center;align-items:center}
.title{font-size:1.55rem;font-weight:700;margin:.15rem 0}
.subtitle{font-size:1.2rem;font-weight:600;margin:.1rem 0}
.big{font-size:2.5rem;font-weight:700;line-height:1.1}
.small{font-size:.85rem}
.muted{color:#b8b8b8}
.theme-light .muted{color:#666}
.mono{font-family:monospace}
.badge{display:inline-block;padding:.2rem .55rem;border-radius:999px;background:#333}
.theme-light .badge{background:rgba(0,0,0,0.08);color:#333}
.icon{font-size:2rem;line-height:1}
.accent-blue{color:#70b7ff}
.theme-light .accent-blue{color:#1765a8}
.accent-blue.card{border-left:4px solid currentColor}
.accent-green{color:#75d99a}
.theme-light .accent-green{color:#237242}
.accent-green.card{border-left:4px solid currentColor}
.accent-amber{color:#ffd166}
.theme-light .accent-amber{color:#8a5900}
.accent-amber.card{border-left:4px solid currentColor}
.accent-red{color:#ff8585}
.theme-light .accent-red{color:#b52f2f}
.accent-red.card{border-left:4px solid currentColor}
.accent-purple{color:#c6a0ff}
.theme-light .accent-purple{color:#7544a8}
.accent-purple.card{border-left:4px solid currentColor}`;
const filenamePattern = /^[a-f0-9]{32}\.png$/;
const allowedTags = new Set(['p', 'div', 'span', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
  'ul', 'ol', 'li', 'strong', 'b', 'em', 'i', 'u', 's', 'br', 'hr', 'blockquote',
  'pre', 'code', 'table', 'thead', 'tbody', 'tr', 'th', 'td']);

function sanitizeHtml(html, warnings = []) {
  const $ = cheerio.load(html, null, false);
  let unsafe = false;
  const warnedClasses = new Set();
  $('*').each((_, node) => {
    if (!allowedTags.has(node.name)) {
      unsafe = true;
      $(node).remove();
      return;
    }
    for (const attr of Object.keys(node.attribs || {})) {
      if (attr !== 'class') {
        unsafe = true;
        $(node).removeAttr(attr);
        continue;
      }
      const retained = [];
      for (const name of node.attribs.class.split(/\s+/).filter(Boolean)) {
        if (Object.hasOwn(STYLE_CLASSES, name)) {
          if (!retained.includes(name)) retained.push(name);
        } else if (!warnedClasses.has(name)) {
          warnedClasses.add(name);
          warnings.push(`Unknown style class dropped: ${name}`);
        }
      }
      if (retained.length) $(node).attr('class', retained.join(' '));
      else $(node).removeAttr('class');
    }
  });
  if (unsafe) throw new Error('HTML rejected: unsupported tags or attributes');
  return $.html();
}

function createAiDisplay({ directory, getConfig, now = Date.now, imageProcessor = sharp, redact = text => text }) {
  function removeFile(name) {
    if (filenamePattern.test(name || '')) {
      try { fs.unlinkSync(path.join(directory, name)); } catch (err) { if (err.code !== 'ENOENT') throw err; }
    }
  }
  let storageReady = false;
  const storageError = () => new Error('AI Display image storage unavailable; check config/ai-display-images permissions and free space');
  function prepareStorage() {
    if (storageReady) return;
    try {
      fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
      for (const name of fs.readdirSync(directory)) removeFile(name);
      storageReady = true;
    } catch (_) {
      throw storageError();
    }
  }
  // Best-effort restart cleanup; a read-only config directory must not prevent startup.
  if (fs.existsSync(directory)) {
    try { prepareStorage(); } catch (_) { /* retried before publication */ }
  }
  const items = new Map();
  let writes = [];
  let generation = 0;
  const instance = crypto.randomBytes(16).toString('hex');
  let revision = 0;
  let previousEnabled;

  function clear() {
    generation++;
    const count = items.size;
    if (count) revision++;
    for (const item of items.values()) removeFile(item.filename);
    items.clear();
    return count;
  }
  function enabled(config = getConfig()) {
    const widget = config?.widgets?.smartWidget;
    return widget?.enabled === true && widget.aiDisplayPublishingEnabled === true &&
      Array.isArray(widget.subWidgets) && widget.subWidgets.some(s => s?.type === 'aiDisplay' && s.enabled === true);
  }
  function sync() {
    const config = getConfig();
    const active = enabled(config);
    if (active !== previousEnabled) { previousEnabled = active; revision++; }
    if (!active) clear();
    for (const [id, item] of items) {
      if (item.expiresAtMs <= now()) { removeFile(item.filename); items.delete(id); revision++; }
    }
    return config;
  }
  function profile() {
    const config = sync();
    const widget = config?.widgets?.smartWidget || {};
    return {
      targetId: 'aiDisplay', enabled: enabled(config), mode: widget.displayMode || 'cycle',
      orientations: ['portrait', 'landscape'].map(orientation => ({
        orientation, grid: config?.gridSize?.[orientation] || null,
        layout: config?.layouts?.[orientation]?.smartWidget || null,
        viewport: null, viewportStatus: 'unavailable'
      })),
      limits: LIMITS
    };
  }
  function list() {
    sync();
    return [...items.values()].map(item => {
      const { filename, expiresAtMs, sizeBytes, ...publicItem } = item;
      if (filename) {
        if (!filenamePattern.test(filename)) throw new Error('Invalid internal image filename');
        publicItem.content = `data:image/png;base64,${fs.readFileSync(path.join(directory, filename)).toString('base64')}`;
      }
      return publicItem;
    });
  }
  function remove(id) {
    sync();
    const item = items.get(id);
    if (!item) throw new Error('AI Display item not found');
    removeFile(item.filename);
    items.delete(id);
    revision++;
    return { id, sizeBytes: item.sizeBytes };
  }
  async function publish(args, { source = 'assistant' } = {}) {
    sync();
    if (!enabled()) throw new Error('AI Display publishing is disabled');
    prepareStorage();
    const currentGeneration = generation;
    if (args.targetId !== 'aiDisplay') throw new Error('Invalid AI Display target');
    if (!['publish', 'update'].includes(args.action)) throw new Error('Invalid action');
    if (args.action === 'update' && !items.has(args.id)) throw new Error('AI Display item not found');
    if (args.action === 'publish' && args.id !== undefined) throw new Error('Do not supply an id when publishing');
    if (typeof args.title !== 'string' || !args.title.trim() || args.title.length > LIMITS.maxTitleLength) throw new Error('Invalid title');
    if (!['html', 'image'].includes(args.type) || typeof args.content !== 'string') throw new Error('Invalid content');
    const ttl = args.ttlSeconds === undefined ? LIMITS.defaultTtlSeconds : args.ttlSeconds;
    if (!Number.isInteger(ttl) || ttl < LIMITS.minTtlSeconds || ttl > LIMITS.maxTtlSeconds) throw new Error('Invalid TTL');
    let content;
    let image;
    const warnings = [];
    if (args.type === 'html') {
      if (Buffer.byteLength(args.content) > LIMITS.maxHtmlBytes) throw new Error('HTML is too large');
      content = sanitizeHtml(redact(args.content), warnings);
      if (!content.trim()) throw new Error('HTML is empty after sanitization');
    } else {
      writes = writes.filter(t => t > now() - 60000);
      if (writes.length >= LIMITS.writesPerMinute) throw new Error('AI Display publishing rate limit reached');
      writes.push(now());
      const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(args.content);
      if (!match || match[2].length > Math.ceil(LIMITS.maxImageBytes / 3) * 4) throw new Error('Invalid image data URI');
      const input = Buffer.from(match[2], 'base64');
      if (input.length > LIMITS.maxImageBytes || input.toString('base64') !== match[2]) throw new Error('Invalid image encoding or size');
      try {
        const decoder = imageProcessor(input, { limitInputPixels: LIMITS.maxImagePixels, animated: false, failOn: 'error' });
        const metadata = await decoder.metadata();
        if (metadata.format !== match[1] || !metadata.width || !metadata.height ||
            metadata.width > LIMITS.maxImageDimension || metadata.height > LIMITS.maxImageDimension ||
            metadata.width * metadata.height > LIMITS.maxImagePixels || (metadata.pages || 1) !== 1) throw new Error('Invalid image dimensions or type');
        image = await decoder.png().toBuffer();
        if (image.length > LIMITS.maxImageBytes) throw new Error('Re-encoded image is too large');
      } catch (_) { throw new Error('Image validation failed'); }
    }
    sync();
    if (generation !== currentGeneration || !enabled()) throw new Error('AI Display publishing was disabled');
    if (args.action === 'update' && !items.has(args.id)) throw new Error('AI Display item not found');
    if (args.action === 'publish' && items.size >= LIMITS.maxItems) throw new Error('AI Display item limit reached');
    if (args.type !== 'image') {
      writes = writes.filter(t => t > now() - 60000);
      if (writes.length >= LIMITS.writesPerMinute) throw new Error('AI Display publishing rate limit reached');
      writes.push(now());
    }
    const id = args.action === 'update' ? args.id : crypto.randomBytes(16).toString('hex');
    const filename = image ? `${crypto.randomBytes(16).toString('hex')}.png` : undefined;
    if (filename) {
      try { fs.writeFileSync(path.join(directory, filename), image, { flag: 'wx', mode: 0o600 }); }
      catch (_) { throw storageError(); }
    }
    const old = items.get(id);
    try { if (old) removeFile(old.filename); } catch (err) { removeFile(filename); throw err; }
    const timestamp = now();
    const expiresAtMs = timestamp + ttl * 1000;
    items.set(id, { id, title: redact(args.title.trim()), type: args.type, content, filename,
      sizeBytes: image ? image.length : Buffer.byteLength(content),
      source: old?.source || (source === 'agent' ? 'agent' : 'assistant'),
      createdAt: old?.createdAt || new Date(timestamp).toISOString(),
      updatedAt: new Date(timestamp).toISOString(),
      updatedBy: source === 'agent' ? 'agent' : 'assistant',
      expiresAt: new Date(expiresAtMs).toISOString(), expiresAtMs });
    revision++;
    return { id, expiresAt: new Date(expiresAtMs).toISOString(), ...(warnings.length ? { warnings } : {}) };
  }
  const timer = setInterval(() => { if (items.size) { try { sync(); } catch (_) { /* retried on next operation */ } } }, 60000);
  timer.unref();
  return { enabled: () => { const config = sync(); return enabled(config); },
    version: () => { sync(); return `${instance}-${revision}`; }, profile, list, remove, clear,
    publish, sync, close: () => clearInterval(timer) };
}

module.exports = { createAiDisplay, sanitizeHtml, LIMITS, STYLE_CLASSES, THEME_CSS };
